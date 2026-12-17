"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/modules/identity";
import { formValues, toFieldErrors, type FormState } from "@/modules/identity/schemas";
import { parseDocument, type SourceFormat } from "./parse";
import {
  approveSchema,
  evalQuestionSchema,
  MAX_UPLOAD_BYTES,
  reviewSchema,
  sourceSchema,
  submitSchema,
} from "./schemas";

function dbError(message: string): string {
  // Database functions raise short, user-safe messages for rule violations.
  const known = [
    "source is withdrawn",
    "source licence has expired",
    "unknown source",
    "unknown document",
    "own content needs a second person, or a re-read at least 48 hours after your review",
    "only processed versions can be reviewed",
    "only reviewed versions can be approved",
    "a review note is required",
  ];
  const hit = known.find((k) => message.includes(k));
  return hit ? hit.charAt(0).toUpperCase() + hit.slice(1) + "." : "The change could not be saved.";
}

export async function registerSource(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("knowledge.manage_sources", "/admin/knowledge/sources");
  const parsed = sourceSchema.safeParse({
    ...Object.fromEntries(formData),
    allowedUses: formData.getAll("allowedUses"),
  });
  if (!parsed.success) return toFieldErrors(parsed.error, formData);
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("knowledge_register_source", {
    p_name: d.name,
    p_publisher: d.publisher,
    p_url: d.url ?? null,
    p_risk_tier: d.riskTier,
    p_licence_type: d.licenceType,
    p_licence_url: d.licenceUrl ?? null,
    p_licence_notes: d.licenceNotes,
    p_allowed_uses: d.allowedUses,
    p_licence_expires_on: d.licenceExpiresOn ?? null,
  });
  if (error) return { error: dbError(error.message), values: formValues(formData) };
  revalidatePath("/admin/knowledge/sources");
  return { ok: true, message: "Source registered." };
}

export async function withdrawSource(formData: FormData): Promise<void> {
  await requirePermission("knowledge.manage_sources", "/admin/knowledge/sources");
  const id = String(formData.get("sourceId") ?? "");
  const supabase = await createClient();
  await supabase.rpc("knowledge_withdraw_source", { p_source: id });
  revalidatePath("/admin/knowledge/sources");
}

async function readUpload(formData: FormData): Promise<{ text: string; format: SourceFormat } | { error: string }> {
  const file = formData.get("file");
  const pasted = String(formData.get("text") ?? "");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES) return { error: "The file is larger than 1 MB." };
    const name = file.name.toLowerCase();
    const format: SourceFormat | null = /\.(md|markdown)$/.test(name) ? "markdown" : /\.txt$/.test(name) ? "text" : null;
    if (!format) return { error: "Only Markdown (.md) and plain text (.txt) files are accepted for now." };
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      return { text, format };
    } catch {
      return { error: "The file is not valid UTF-8 text." };
    }
  }
  if (pasted.trim()) {
    if (new TextEncoder().encode(pasted).length > MAX_UPLOAD_BYTES) return { error: "The text is larger than 1 MB." };
    const format = formData.get("format") === "text" ? "text" : "markdown";
    return { text: pasted, format };
  }
  return { error: "Choose a file or paste the text." };
}

/** Uploads a document (or a new version), parses it and stores chunks for review. */
export async function submitDocument(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("knowledge.submit", "/admin/knowledge/upload");
  const parsed = submitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error, formData);
  const values = formValues(formData);
  if (!parsed.data.documentId && !parsed.data.sourceId) return { error: "Choose a registered source.", values };
  const upload = await readUpload(formData);
  if ("error" in upload) return { error: upload.error, values };

  const result = parseDocument(upload.text, upload.format, parsed.data.title);
  if (result.chunks.length === 0) return { error: "Nothing could be extracted from the document.", values };

  const supabase = await createClient();
  const { data: versionId, error } = await supabase.rpc("knowledge_submit", {
    p_document: parsed.data.documentId ?? null,
    p_source: parsed.data.sourceId ?? null,
    p_title: parsed.data.title,
    p_pathway: parsed.data.pathway,
    p_topic: parsed.data.topic,
    p_level: parsed.data.level,
    p_format: upload.format,
    p_text: upload.text,
  });
  if (error || typeof versionId !== "string") return { error: dbError(error?.message ?? ""), values };

  const { error: storeError } = await supabase.rpc("knowledge_store_processing", {
    p_version: versionId,
    p_chunks: result.chunks,
    p_checks: result.checks,
  });
  if (storeError) return { error: dbError(storeError.message) };
  redirect(`/admin/knowledge/versions/${versionId}`);
}

export async function reviewVersion(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("knowledge.review", "/admin/knowledge");
  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error, formData);
  const supabase = await createClient();
  const { error } = await supabase.rpc("knowledge_review", {
    p_version: parsed.data.versionId,
    p_decision: parsed.data.decision,
    p_note: parsed.data.note,
  });
  if (error) return { error: dbError(error.message) };
  revalidatePath(`/admin/knowledge/versions/${parsed.data.versionId}`);
  return { ok: true, message: parsed.data.decision === "pass" ? "Marked as human-reviewed." : "Rejected." };
}

export async function approveVersion(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("knowledge.approve", "/admin/knowledge");
  const parsed = approveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error, formData);
  const supabase = await createClient();
  const { error } = await supabase.rpc("knowledge_approve", {
    p_version: parsed.data.versionId,
    p_note: parsed.data.note,
  });
  if (error) return { error: dbError(error.message) };
  revalidatePath(`/admin/knowledge/versions/${parsed.data.versionId}`);
  return { ok: true, message: "Approved. It is now searchable." };
}

export async function addEvalQuestion(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("knowledge.review", "/admin/knowledge/eval");
  const parsed = evalQuestionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return toFieldErrors(parsed.error, formData);
  const supabase = await createClient();
  const { error } = await supabase.rpc("knowledge_add_eval_question", {
    p_question: parsed.data.question,
    p_document: parsed.data.documentId,
    p_phrase: parsed.data.phrase,
  });
  if (error) return { error: dbError(error.message) };
  revalidatePath("/admin/knowledge/eval");
  return { ok: true, message: "Question added." };
}

export async function runEval(): Promise<void> {
  await requirePermission("knowledge.review", "/admin/knowledge/eval");
  const supabase = await createClient();
  await supabase.rpc("knowledge_run_eval", { p_k: 8 });
  revalidatePath("/admin/knowledge/eval");
}
