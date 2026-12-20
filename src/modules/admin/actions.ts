"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/modules/identity";
import { roleChangeSchema, type FormState } from "@/modules/identity/schemas";

/**
 * Grants or revokes a role. The server checks the caller here, and the database
 * function checks again (permission, MFA, no self-change, last super admin) and
 * writes the audit event.
 */
export async function changeRole(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("roles.grant_basic", "/admin/users");
  const parsed = roleChangeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid request." };

  const supabase = await createClient();
  const fn = parsed.data.op === "grant" ? "grant_role" : "revoke_role";
  const { error } = await supabase.rpc(fn, { p_user: parsed.data.userId, p_role: parsed.data.role });
  if (error) {
    const known = [
      "you cannot change your own roles",
      "cannot remove the last super admin",
      "cannot remove an account's only role",
    ];
    const hit = known.find((k) => error.message.includes(k));
    if (hit) return { error: hit.charAt(0).toUpperCase() + hit.slice(1) + "." };
    if (error.code === "42501") return { error: "You do not have permission to change that role." };
    return { error: "The role could not be changed." };
  }
  revalidatePath("/admin/users");
  return { ok: true, message: `Role ${parsed.data.op === "grant" ? "granted" : "revoked"}.` };
}
