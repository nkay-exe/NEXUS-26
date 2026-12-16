import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const auditEventSchema = z.object({
  id: z.coerce.number(),
  occurred_at: z.string(),
  actor_id: z.uuid().nullable(),
  action: z.string(),
  target_type: z.string().nullable(),
  target_id: z.string().nullable(),
  ip: z.string().nullable(),
  details: z.record(z.string(), z.unknown()),
});
export type AuditEvent = z.infer<typeof auditEventSchema>;

/** Newest audit events first. The database refuses callers without audit.read at aal2. */
export async function listAuditEvents(options: { limit?: number; beforeId?: number } = {}): Promise<AuditEvent[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_audit_events", {
    p_limit: options.limit ?? 50,
    p_before_id: options.beforeId ?? null,
  });
  if (error) throw new Error(`Could not load the audit log: ${error.message}`);
  return z.array(auditEventSchema).parse(data);
}
