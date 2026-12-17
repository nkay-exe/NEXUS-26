import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { STATUSES } from "./schemas";

const sourceRow = z.object({
  id: z.uuid(),
  name: z.string(),
  publisher: z.string(),
  url: z.string().nullable(),
  risk_tier: z.enum(["official", "open", "own"]),
  licence_type: z.string(),
  licence_url: z.string().nullable(),
  licence_notes: z.string(),
  allowed_uses: z.array(z.string()),
  licence_expires_on: z.string().nullable(),
  recheck_on: z.string(),
  withdrawn_at: z.string().nullable(),
  usable: z.boolean(),
  documents: z.number(),
});
export type SourceRow = z.infer<typeof sourceRow>;

const versionRow = z.object({
  id: z.uuid(),
  document_id: z.uuid(),
  title: z.string(),
  version_number: z.number(),
  status: z.enum(STATUSES),
  pathway: z.string(),
  topic: z.string(),
  level: z.string(),
  source_name: z.string(),
  risk_tier: z.string(),
  submitted_at: z.string(),
  reviewed_at: z.string().nullable(),
  approved_at: z.string().nullable(),
  retired_reason: z.string().nullable(),
  chunk_count: z.number(),
  warnings: z.number(),
});
export type VersionRow = z.infer<typeof versionRow>;

const checkSchema = z.object({
  level: z.enum(["error", "warning", "info"]),
  code: z.string(),
  message: z.string(),
  chunk: z.number().optional(),
});

const versionDetail = z.object({
  version: z.object({
    id: z.uuid(),
    document_id: z.uuid(),
    version_number: z.number(),
    status: z.enum(STATUSES),
    source_format: z.string(),
    content_hash: z.string(),
    checks: z.array(checkSchema),
    submitted_by: z.string().nullable(),
    submitted_at: z.string(),
    reviewed_by: z.string().nullable(),
    reviewed_at: z.string().nullable(),
    review_note: z.string().nullable(),
    approved_by: z.string().nullable(),
    approved_at: z.string().nullable(),
    approval_rule: z.string().nullable(),
    retired_reason: z.string().nullable(),
  }),
  document: z.object({ id: z.uuid(), title: z.string(), pathway: z.string(), topic: z.string(), level: z.string() }),
  source: sourceRow.omit({ documents: true }),
  chunks: z.array(
    z.object({
      id: z.uuid(),
      ordinal: z.number(),
      heading_path: z.array(z.string()),
      content: z.string(),
      word_count: z.number(),
      has_code: z.boolean(),
      has_table: z.boolean(),
    }),
  ),
  approval_rule_if_approved_now: z.string().nullable(),
  previous_approved: z.object({ id: z.uuid(), version_number: z.number() }).nullable(),
});
export type VersionDetail = z.infer<typeof versionDetail>;

const searchHit = z.object({
  chunk_id: z.uuid(),
  rank: z.number(),
  heading_path: z.array(z.string()),
  content: z.string(),
  document_id: z.uuid(),
  document_title: z.string(),
  version_number: z.number(),
  source_name: z.string(),
  publisher: z.string(),
  source_url: z.string().nullable(),
  licence_type: z.string(),
});
export type SearchHit = z.infer<typeof searchHit>;

const evalState = z.object({
  questions: z.array(z.object({ id: z.uuid(), question: z.string(), expected_phrase: z.string(), document_title: z.string() })),
  runs: z.array(z.object({ id: z.number(), run_at: z.string(), method: z.string(), k: z.number(), questions: z.number(), hits: z.number() })),
  last_run: z
    .object({
      id: z.number(),
      run_at: z.string(),
      k: z.number(),
      questions: z.number(),
      hits: z.number(),
      details: z.array(z.object({ question: z.string(), hit: z.boolean(), rank: z.number().nullable() })),
    })
    .nullable(),
});
export type EvalState = z.infer<typeof evalState>;

async function rpc<T>(fn: string, args: Record<string, unknown>, schema: z.ZodType<T>): Promise<T> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(`${fn} failed: ${error.message}`);
  return schema.parse(data);
}

export const listSources = () => rpc("knowledge_list_sources", {}, z.array(sourceRow));
export const listVersions = (status?: string) =>
  rpc("knowledge_list_versions", { p_status: status ?? null }, z.array(versionRow));
export const getVersion = (id: string) => rpc("knowledge_get_version", { p_version: id }, versionDetail.nullable());
export const searchKnowledge = (q: string, pathway?: string, limit = 8) =>
  rpc("knowledge_search", { p_query: q, p_limit: limit, p_pathway: pathway ?? null }, z.array(searchHit));
export const getEval = () => rpc("knowledge_list_eval", {}, evalState);
