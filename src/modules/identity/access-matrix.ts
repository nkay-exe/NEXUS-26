/**
 * The access matrix: for every principal and every protected action,
 * whether it must be allowed. The database tests in
 * supabase/tests/db/access-matrix.test.ts execute every cell against the real
 * migrations, and fail if any cell is missing or behaves differently.
 *
 * Staff roles count only after multi-factor authentication (aal2). Without it
 * a staff member has exactly the rights of a learner.
 */

export const PRINCIPALS = [
  "anon",
  "learner",
  "reviewer_no_mfa",
  "reviewer",
  "admin_no_mfa",
  "admin",
  "super_admin_no_mfa",
  "super_admin",
] as const;
export type PrincipalKey = (typeof PRINCIPALS)[number];

export const ACTIONS = [
  "profile.read_own",
  "profile.read_other",
  "profile.update_own",
  "profile.update_other",
  "roles.read_own",
  "roles.read_other",
  "roles.insert_direct",
  "roles.grant_reviewer",
  "roles.revoke_reviewer",
  "roles.grant_admin",
  "roles.change_own",
  "consent.record_own",
  "consent.insert_for_other",
  "consent.read_other",
  "users.list",
  "audit.read",
  "audit.insert_direct",
  "audit.update",
  "audit.delete",
  "auth_event.log",
  "knowledge.search_approved",
  "knowledge.search_finds_unapproved",
  "knowledge.read_unapproved",
  "knowledge.register_source",
  "knowledge.submit",
  "knowledge.review",
  "knowledge.approve",
  "knowledge.insert_chunk_direct",
  "knowledge.edit_approved_chunk",
  "courses.read_lesson",
  "courses.read_quiz_answers",
  "courses.manage",
  "courses.approve_quiz",
  "courses.read_other_progress",
  "courses.insert_progress_direct",
] as const;
export type ActionKey = (typeof ACTIONS)[number];

type Row = Record<ActionKey, boolean>;

const none: Row = Object.fromEntries(ACTIONS.map((a) => [a, false])) as Row;

const learner: Row = {
  ...none,
  "profile.read_own": true,
  "profile.update_own": true,
  "roles.read_own": true,
  "consent.record_own": true,
  "auth_event.log": true,
  "knowledge.search_approved": true,
  "courses.read_lesson": true,
};

const admin: Row = {
  ...learner,
  "profile.read_other": true,
  "roles.read_other": true,
  "roles.grant_reviewer": true,
  "roles.revoke_reviewer": true,
  "consent.read_other": true,
  "users.list": true,
  "audit.read": true,
  "knowledge.read_unapproved": true,
  "knowledge.register_source": true,
  "knowledge.submit": true,
  "knowledge.review": true,
  "knowledge.approve": true,
  "courses.read_quiz_answers": true,
  "courses.manage": true,
  "courses.approve_quiz": true,
};

// Reviewers (after MFA) read, review and approve knowledge but cannot register sources or upload.
const reviewer: Row = {
  ...learner,
  "knowledge.read_unapproved": true,
  "knowledge.review": true,
  "knowledge.approve": true,
  "courses.read_quiz_answers": true,
  "courses.approve_quiz": true,
};

export const ACCESS_MATRIX: Record<PrincipalKey, Row> = {
  anon: none,
  learner,
  reviewer_no_mfa: learner,
  reviewer,
  admin_no_mfa: learner,
  admin,
  super_admin_no_mfa: learner,
  super_admin: { ...admin, "roles.grant_admin": true },
};
