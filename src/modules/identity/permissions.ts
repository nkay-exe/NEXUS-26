/** Permission keys defined in supabase/migrations (identity.permissions). */
export const PERMISSIONS = [
  "profile.read_own",
  "profile.update_own",
  "consent.manage_own",
  "knowledge.review",
  "knowledge.read_all",
  "knowledge.manage_sources",
  "knowledge.submit",
  "knowledge.approve",
  "knowledge.search",
  "courses.manage",
  "courses.learn",
  "admin.access",
  "users.read",
  "roles.grant_basic",
  "roles.grant_privileged",
  "audit.read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = ["learner", "reviewer", "admin", "super_admin"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  learner: "Learner",
  reviewer: "Reviewer",
  admin: "Admin",
  super_admin: "Super admin",
};

/** Roles that only super admins may grant or revoke. Mirrors identity.check_role_change. */
export const PRIVILEGED_ROLES: readonly Role[] = ["admin", "super_admin"];

/** Current privacy notice version; bump it when src/app/privacy/page.tsx changes materially. */
export const PRIVACY_NOTICE_VERSION = "0.2-draft";
