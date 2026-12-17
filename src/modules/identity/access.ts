import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { needsOnboarding } from "./oauth";
import { PERMISSIONS, ROLES, type Permission } from "./permissions";

const accessSchema = z.object({
  user_id: z.uuid(),
  display_name: z.string().nullable(),
  aal: z.enum(["aal1", "aal2"]),
  roles: z.array(z.enum(ROLES)),
  permissions: z.array(z.enum(PERMISSIONS)),
  mfa_required: z.boolean(),
});

export type Access = z.infer<typeof accessSchema> & {
  /** Staff member who has not completed MFA in this session. */
  needsMfa: boolean;
  /** Account made with Google / GitHub / Apple that has not yet accepted the privacy notice (see oauth.ts). */
  needsOnboarding: boolean;
  can: (p: Permission) => boolean;
};

/**
 * The current user's roles and effective permissions, as computed by the
 * database (public.my_access). Returns null when signed out. Cached per request.
 */
export const getAccess = cache(async (): Promise<Access | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return null;

  const { data, error } = await supabase.rpc("my_access");
  if (error) throw new Error(`Could not load access: ${error.message}`);
  if (data === null) return null;

  const parsed = accessSchema.parse(data);
  const permissions = new Set<Permission>(parsed.permissions);
  return {
    ...parsed,
    needsMfa: parsed.mfa_required && parsed.aal !== "aal2",
    needsOnboarding: needsOnboarding(claims.claims),
    can: (p) => permissions.has(p),
  };
});

/** Signed-in user or redirect to the login page. */
export async function requireUser(nextPath: string): Promise<Access> {
  const access = await getAccess();
  if (!access) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (access.needsOnboarding) redirect(`/auth/welcome?next=${encodeURIComponent(nextPath)}`);
  return access;
}

/**
 * Signed-in user holding `permission`. Staff who have not completed MFA are
 * sent to the MFA page; everyone else without the permission gets a 404 so
 * admin pages are not discoverable.
 */
export async function requirePermission(permission: Permission, nextPath: string): Promise<Access> {
  const access = await requireUser(nextPath);
  if (access.can(permission)) return access;
  if (access.needsMfa) redirect(`/auth/mfa?next=${encodeURIComponent(nextPath)}`);
  notFound();
}

/** Signed-in user holding at least one of `permissions` (same MFA and 404 behaviour). */
export async function requireAnyPermission(permissions: Permission[], nextPath: string): Promise<Access> {
  const access = await requireUser(nextPath);
  if (permissions.some((p) => access.can(p))) return access;
  if (access.needsMfa) redirect(`/auth/mfa?next=${encodeURIComponent(nextPath)}`);
  notFound();
}
