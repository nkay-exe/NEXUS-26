"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/modules/identity";
import { ANSWERS } from "./answers";
import { getLab, runChecks, shapeProblem, type TaskResult } from "./labs";
import { topologySchema } from "./topology";

const workSchema = z.object({
  topology: topologySchema,
  history: z
    .array(
      z.object({
        from: z.string().regex(/^[a-z0-9-]{1,24}$/),
        to: z.string().max(63),
        command: z.enum(["ping", "traceroute"]).optional(),
      }),
    )
    .max(40),
});

export type LabSave = {
  tasks: Record<string, TaskResult>;
  questions: Record<string, { correct: boolean; explanation: string }>;
  completed: boolean;
  saveError?: string;
};

/**
 * Grades a lab on the server: the network and ping history are validated, the simulator re-runs the
 * history, every task check runs again, and answered questions are marked. Then the work is saved.
 */
export async function saveLab(
  slug: string,
  work: unknown,
  answers: Record<string, number>,
): Promise<LabSave | { error: string }> {
  const lab = getLab(slug);
  if (!lab) return { error: "Unknown lab." };
  await requirePermission("courses.learn", `/labs/${slug}`);
  const parsed = workSchema.safeParse(work);
  if (!parsed.success)
    return {
      error: "The network couldn't be read. Reset the lab and try again.",
    };
  const problem = shapeProblem(lab, parsed.data.topology);
  if (problem) return { error: problem };

  const tasks = runChecks(lab, parsed.data.topology, parsed.data.history);
  const key = ANSWERS[slug] ?? {};
  const questions: LabSave["questions"] = {};
  for (const q of lab.questions) {
    const given = answers?.[q.id];
    if (typeof given === "number" && key[q.id])
      questions[q.id] = {
        correct: given === key[q.id].correct,
        explanation: key[q.id].explanation,
      };
  }
  const tasksPassed = Object.entries(tasks)
    .filter(([, r]) => r.ok)
    .map(([id]) => id);
  const questionsCorrect = Object.entries(questions)
    .filter(([, r]) => r.correct)
    .map(([id]) => id);
  const total = lab.tasks.length + lab.questions.length;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("learning_save_sim_lab", {
    p_lab: slug,
    p_work: { ...parsed.data, answers },
    p_tasks: tasksPassed,
    p_questions: questionsCorrect,
    p_total: total,
  });
  const completed = tasksPassed.length + questionsCorrect.length === total;
  if (error) {
    const saveError = error.message.includes("too many")
      ? "Saved a moment ago. Wait a second and try again."
      : "Your results are below, but they couldn't be saved.";
    return { tasks, questions, completed, saveError };
  }
  return {
    tasks,
    questions,
    completed:
      completed ||
      Boolean((data as { completed_at: string | null } | null)?.completed_at),
  };
}
