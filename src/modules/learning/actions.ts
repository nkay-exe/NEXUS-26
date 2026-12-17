"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/modules/identity";
import type { FormState } from "@/modules/identity/schemas";
import { parseDocument } from "@/modules/knowledge/parse";
import { checkAnswer, generateProblem } from "@/modules/labs/subnet";
import { AVAILABLE_COURSES, loadCourse } from "./content";
import { getAdminCourse, quizResult, type QuizResult } from "./data";

const uuid = z.uuid();

export type QuizState = { error?: string; result?: QuizResult; answers?: Record<string, number> };

export async function submitQuiz(_prev: QuizState, formData: FormData): Promise<QuizState> {
  await requirePermission("courses.learn", "/courses");
  const lesson = uuid.safeParse(formData.get("lessonId"));
  if (!lesson.success) return { error: "Unknown lesson." };
  const answers: Record<string, number> = {};
  for (const [name, value] of formData) {
    const m = /^q:([a-z0-9-]{1,60})$/.exec(name);
    if (m && /^\d$/.test(String(value))) answers[m[1]] = Number(value);
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("learning_submit_quiz", { p_lesson: lesson.data, p_answers: answers });
  if (error) {
    const msg = error.message.includes("too many attempts") ? "Too many attempts. Wait a minute and try again." : "The quiz could not be submitted.";
    return { error: msg, answers };
  }
  revalidatePath("/courses", "layout");
  return { result: quizResult.parse(data), answers };
}

export async function completeLesson(formData: FormData): Promise<void> {
  await requirePermission("courses.learn", "/courses");
  const lesson = uuid.safeParse(formData.get("lessonId"));
  if (!lesson.success) return;
  const supabase = await createClient();
  await supabase.rpc("learning_complete_lesson", { p_lesson: lesson.data });
  revalidatePath("/courses", "layout");
}

export type LabCheck = { correct: boolean; answer: string; explanation: string } | { error: string };

/** Checks a subnetting answer on the server (the problem is rebuilt from its seed) and records the result. */
export async function checkSubnetAnswer(seed: number, given: string): Promise<LabCheck> {
  await requirePermission("courses.learn", "/labs/subnetting");
  if (!Number.isInteger(seed) || seed < 1 || seed > 2_000_000_000 || given.length > 64) return { error: "Invalid answer." };
  const problem = generateProblem(seed);
  const result = checkAnswer(problem, given);
  const supabase = await createClient();
  const { error } = await supabase.rpc("learning_record_lab", {
    p_lab: "subnetting",
    p_kind: problem.kind,
    p_seed: seed,
    p_correct: result.correct,
  });
  if (error) return { error: error.message.includes("too many") ? "Slow down a little: too many answers in a minute." : "Could not save your answer." };
  return result;
}

const sha256 = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

/**
 * Imports (or updates) a course from the repository. Lesson text goes through the Knowledge Core as
 * new document versions that still need human review and approval; unchanged lessons are skipped.
 */
export async function importCourse(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("courses.manage", "/admin/courses");
  await requirePermission("knowledge.submit", "/admin/courses");
  const slug = String(formData.get("course") ?? "");
  if (!(AVAILABLE_COURSES as readonly string[]).includes(slug)) return { error: "Unknown course." };

  const { manifest, texts } = await loadCourse(slug);
  const supabase = await createClient();

  // One own-content source per course, registered on first import.
  const { data: sources, error: sourcesError } = await supabase.rpc("knowledge_list_sources");
  if (sourcesError) return { error: "Could not read the source register." };
  let source = (sources as { id: string; name: string; withdrawn_at: string | null }[]).find(
    (s) => s.name === manifest.source.name && !s.withdrawn_at,
  )?.id;
  if (!source) {
    const { data, error } = await supabase.rpc("knowledge_register_source", {
      p_name: manifest.source.name,
      p_publisher: manifest.source.publisher,
      p_url: null,
      p_risk_tier: "own",
      p_licence_type: "own_content",
      p_licence_url: null,
      p_licence_notes: manifest.source.licence_notes,
      p_allowed_uses: ["learning_content", "orion_answers"],
      p_licence_expires_on: null,
    });
    if (error || typeof data !== "string") return { error: "Could not register the course source." };
    source = data;
  }

  const existing = new Map((await getAdminCourse(slug))?.lessons.map((l) => [l.slug, l]) ?? []);
  let submitted = 0;
  let unchanged = 0;
  const modules = [];
  for (const m of manifest.modules) {
    const lessons = [];
    for (const l of m.lessons) {
      const text = texts.get(l.slug)!;
      const current = existing.get(l.slug);
      let documentId = current?.document_id;
      if (current && current.latest_version?.content_hash === sha256(text)) {
        unchanged++;
      } else {
        const parsed = parseDocument(text, "markdown", l.title);
        const { data: versionId, error } = await supabase.rpc("knowledge_submit", {
          p_document: documentId ?? null,
          p_source: documentId ? null : source,
          p_title: l.title,
          p_pathway: manifest.pathway,
          p_topic: l.topic,
          p_level: manifest.level,
          p_format: "markdown",
          p_text: text,
        });
        if (error || typeof versionId !== "string") return { error: `Could not submit "${l.title}".` };
        const { error: storeError } = await supabase.rpc("knowledge_store_processing", {
          p_version: versionId,
          p_chunks: parsed.chunks,
          p_checks: parsed.checks,
        });
        if (storeError) return { error: `Could not process "${l.title}".` };
        if (!documentId) {
          const { data: detail } = await supabase.rpc("knowledge_get_version", { p_version: versionId });
          documentId = (detail as { document: { id: string } } | null)?.document.id;
        }
        submitted++;
      }
      if (!documentId) return { error: `Could not find the document for "${l.title}".` };
      lessons.push({ slug: l.slug, title: l.title, minutes: l.minutes, lab: l.lab ?? null, document_id: documentId, quiz: l.quiz });
    }
    modules.push({ slug: m.slug, title: m.title, lessons });
  }

  const { error } = await supabase.rpc("learning_upsert_course", {
    p_course: { ...manifest, source: undefined, modules },
  });
  if (error) return { error: "Could not save the course structure." };
  revalidatePath("/admin/courses");
  return {
    ok: true,
    message: `Imported. ${submitted} lesson${submitted === 1 ? "" : "s"} sent for review, ${unchanged} unchanged.`,
  };
}

export async function approveQuiz(formData: FormData): Promise<void> {
  await requirePermission("knowledge.approve", "/admin/courses");
  const lesson = uuid.safeParse(formData.get("lessonId"));
  if (!lesson.success) return;
  const supabase = await createClient();
  await supabase.rpc("learning_approve_quiz", { p_lesson: lesson.data });
  revalidatePath("/admin/courses");
}
