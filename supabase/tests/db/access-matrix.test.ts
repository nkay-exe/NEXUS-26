import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ACCESS_MATRIX,
  ACTIONS,
  PRINCIPALS,
  type ActionKey,
  type PrincipalKey,
} from "@/modules/identity/access-matrix";
import { as, connect, createUser, resetDatabase, succeeds, type Principal } from "./harness";
import { seedCourse, seedKnowledge, type CourseFixture, type KnowledgeFixture } from "./knowledge-fixture";

let db: Client;
const ids: Record<string, string> = {};
const kn = {} as KnowledgeFixture;
const course = {} as CourseFixture;

beforeAll(async () => {
  await resetDatabase();
  db = await connect();
  for (const name of ["learner", "other", "reviewer", "admin", "super_admin", "target_reviewer"]) {
    ids[name] = await createUser(db, `${name}@example.test`);
  }
  for (const role of ["reviewer", "admin", "super_admin"]) {
    await db.query("insert into identity.user_roles (user_id, role_key) values ($1, $2)", [ids[role], role]);
  }
  await db.query("insert into identity.user_roles (user_id, role_key) values ($1, 'reviewer')", [
    ids.target_reviewer,
  ]);
  Object.assign(kn, await seedKnowledge(db, ids.admin));
  Object.assign(course, await seedCourse(db, kn.document, ids.admin));
  await db.query("insert into learning.lesson_progress (user_id, lesson_id) values ($1, $2)", [ids.other, course.lesson]);
});

afterAll(async () => {
  await db?.end();
});

function principal(key: PrincipalKey): Principal {
  if (key === "anon") return { kind: "anon" };
  const noMfa = key.endsWith("_no_mfa");
  const base = key.replace(/_no_mfa$/, "");
  return { kind: "user", id: ids[base], aal: noMfa ? "aal1" : "aal2" };
}

function self(key: PrincipalKey): string | undefined {
  return key === "anon" ? undefined : ids[key.replace(/_no_mfa$/, "")];
}

/** Number of rows returned or affected, or 0 if the database refused the statement. */
async function rows(c: Client, sql: string, params: unknown[] = []): Promise<number> {
  await c.query("savepoint probe");
  try {
    const r = await c.query(sql, params);
    await c.query("release savepoint probe");
    return r.rowCount ?? 0;
  } catch {
    await c.query("rollback to savepoint probe");
    return 0;
  }
}

/** True if the statement ran without a database error. */
async function ok(c: Client, sql: string, params: unknown[] = []): Promise<boolean> {
  await c.query("savepoint probe");
  const passed = await succeeds(() => c.query(sql, params));
  await c.query(passed ? "release savepoint probe" : "rollback to savepoint probe");
  return passed;
}

/** Each probe returns true only if the action actually took effect or returned data. */
const PROBES: Record<ActionKey, (c: Client, me: string | undefined) => Promise<boolean>> = {
  "profile.read_own": async (c, me) =>
    me !== undefined && (await rows(c, "select 1 from identity.profiles where id = $1", [me])) === 1,
  "profile.read_other": async (c) =>
    (await rows(c, "select 1 from identity.profiles where id = $1", [ids.other])) === 1,
  "profile.update_own": async (c, me) =>
    me !== undefined &&
    (await ok(c, "select public.update_my_profile('New name')")) &&
    (await rows(c, "select 1 from identity.profiles where id = $1 and display_name = 'New name'", [me])) === 1,
  "profile.update_other": async (c) =>
    (await rows(c, "update identity.profiles set display_name = 'hacked' where id = $1", [ids.other])) > 0,
  "roles.read_own": async (c, me) =>
    me !== undefined && (await rows(c, "select 1 from identity.user_roles where user_id = $1", [me])) > 0,
  "roles.read_other": async (c) =>
    (await rows(c, "select 1 from identity.user_roles where user_id = $1", [ids.other])) > 0,
  "roles.insert_direct": async (c) =>
    ok(c, "insert into identity.user_roles (user_id, role_key) values ($1, 'admin')", [ids.other]),
  "roles.grant_reviewer": async (c) =>
    (await ok(c, "select public.grant_role($1, 'reviewer')", [ids.other])) &&
    (await rows(c, "select 1 from identity.user_roles where user_id = $1 and role_key = 'reviewer'", [ids.other])) === 1,
  "roles.revoke_reviewer": async (c) =>
    ok(c, "select public.revoke_role($1, 'reviewer')", [ids.target_reviewer]),
  "roles.grant_admin": async (c) => ok(c, "select public.grant_role($1, 'admin')", [ids.other]),
  "roles.change_own": async (c, me) =>
    me !== undefined && (await ok(c, "select public.grant_role($1, 'reviewer')", [me])),
  "consent.record_own": async (c, me) =>
    me !== undefined && (await ok(c, "select public.record_consent('privacy_notice', '9.9')")),
  "consent.insert_for_other": async (c) =>
    ok(c, "insert into identity.consents (user_id, notice_key, notice_version) values ($1, 'privacy_notice', '1')", [
      ids.other,
    ]),
  "consent.read_other": async (c) =>
    (await rows(c, "select 1 from identity.consents where user_id = $1", [ids.other])) > 0,
  "users.list": async (c) => (await rows(c, "select * from public.admin_list_users()")) > 0,
  "audit.read": async (c) =>
    (await rows(c, "select 1 from audit.audit_events limit 1")) > 0 &&
    (await rows(c, "select * from public.admin_list_audit_events()")) > 0,
  "audit.insert_direct": async (c) => ok(c, "insert into audit.audit_events (action) values ('fake.event')"),
  "audit.update": async (c) => (await rows(c, "update audit.audit_events set action = 'tampered.event'")) > 0,
  "audit.delete": async (c) => (await rows(c, "delete from audit.audit_events")) > 0,
  "auth_event.log": async (c) => ok(c, "select public.log_auth_event('auth.sign_in')"),
  "knowledge.search_approved": async (c) =>
    (await rows(c, "select * from public.knowledge_search('approved ospf passage')")) > 0,
  "knowledge.search_finds_unapproved": async (c) =>
    (await rows(
      c,
      "select * from public.knowledge_search('draft secret passage reviewed awaiting approval', 30) where content ilike '%draft secret%' or content ilike '%awaiting approval%'",
    )) > 0,
  "knowledge.read_unapproved": async (c) =>
    (await rows(c, "select 1 from knowledge.chunks where version_id = $1", [kn.processedVersion])) > 0 &&
    (await ok(c, "select public.knowledge_get_version($1)", [kn.processedVersion])),
  "knowledge.register_source": async (c) =>
    ok(
      c,
      "select public.knowledge_register_source('Probe source', 'Probe', null, 'official', 'cc_by', 'https://example.org/licence', '', array['orion_answers'], null)",
    ),
  "knowledge.submit": async (c) =>
    ok(
      c,
      "select public.knowledge_submit(null, $1, 'Probe doc', 'network', 'probe', 'foundation', 'markdown', '# Probe')",
      [kn.source],
    ),
  "knowledge.review": async (c) =>
    ok(c, "select public.knowledge_review($1, 'pass', 'Checked against the RFC')", [kn.processedVersion]),
  "knowledge.approve": async (c) =>
    ok(c, "select public.knowledge_approve($1, 'ok')", [kn.reviewedVersion]),
  "knowledge.insert_chunk_direct": async (c) =>
    ok(
      c,
      "insert into knowledge.chunks (version_id, ordinal, content, word_count) values ($1, 99, 'injected', 1)",
      [kn.processedVersion],
    ),
  "knowledge.edit_approved_chunk": async (c) =>
    (await rows(c, "update knowledge.chunks set content = 'tampered' where version_id = $1", [kn.approvedVersion])) >
    0,
  "courses.read_lesson": async (c) =>
    (await rows(c, "select 1 from public.learning_get_lesson('probe-course', 'ospf') as l where l ->> 'text' like '%approved ospf%'")) ===
    1,
  "courses.read_quiz_answers": async (c) =>
    (await rows(c, "select 1 from public.learning_admin_quiz($1) as q where q -> 0 ? 'correct_index'", [course.lesson])) === 1,
  "courses.manage": async (c) =>
    ok(
      c,
      `select public.learning_upsert_course('{"slug":"probe-2","title":"Probe two","pathway":"network","level":"foundation","modules":[]}')`,
    ),
  "courses.approve_quiz": async (c) => ok(c, "select public.learning_approve_quiz($1)", [course.lesson]),
  "courses.read_other_progress": async (c) =>
    (await rows(c, "select 1 from learning.lesson_progress where user_id = $1", [ids.other])) > 0,
  "courses.insert_progress_direct": async (c, me) =>
    ok(c, "insert into learning.lesson_progress (user_id, lesson_id) values ($1, $2)", [me ?? ids.other, course.lesson]),
};

describe("access matrix", () => {
  beforeAll(async () => {
    await db.query(
      "insert into identity.consents (user_id, notice_key, notice_version) values ($1, 'privacy_notice', '1.0')",
      [ids.other],
    );
  });

  it("declares an expectation and a probe for every principal and action", () => {
    let cells = 0;
    for (const p of PRINCIPALS) {
      for (const a of ACTIONS) {
        expect(typeof ACCESS_MATRIX[p][a], `${p} × ${a}`).toBe("boolean");
        expect(PROBES[a], a).toBeTypeOf("function");
        cells++;
      }
    }
    expect(cells).toBe(PRINCIPALS.length * ACTIONS.length);
  });

  for (const p of PRINCIPALS) {
    for (const a of ACTIONS) {
      const expected = ACCESS_MATRIX[p][a];
      it(`${p} ${expected ? "can" : "cannot"} ${a}`, async () => {
        const actual = await as(db, principal(p), (c) => PROBES[a](c, self(p)));
        expect(actual).toBe(expected);
      });
    }
  }
});
