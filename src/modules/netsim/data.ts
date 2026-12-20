import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const saved = z
  .object({
    work: z.object({
      topology: z.unknown(),
      history: z.array(z.object({ from: z.string(), to: z.string(), command: z.enum(["ping", "traceroute"]).optional() })),
      answers: z.record(z.string(), z.number()).optional(),
    }),
    tasks_passed: z.array(z.string()),
    questions_correct: z.array(z.string()),
    total: z.number(),
    completed_at: z.string().nullable(),
  })
  .nullable();
export type SavedLab = z.infer<typeof saved>;

const summary = z.array(
  z.object({
    lab: z.string(),
    passed: z.number(),
    total: z.number(),
    completed_at: z.string().nullable(),
  }),
);
export type LabSummary = z.infer<typeof summary>;

/** The learner's saved work for a lab, or null. Returns null too if progress can't be read, so the lab still opens. */
export async function getSavedLab(slug: string): Promise<SavedLab> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("learning_get_sim_lab", {
    p_lab: slug,
  });
  if (error) return null;
  const r = saved.safeParse(data);
  return r.success ? r.data : null;
}

export async function getLabSummary(): Promise<LabSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("learning_sim_lab_summary");
  if (error) return [];
  const r = summary.safeParse(data);
  return r.success ? r.data : [];
}
