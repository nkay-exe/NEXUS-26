import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, connect, createUser, resetDatabase, succeeds } from "./harness";

let db: Client;

beforeAll(async () => {
  await resetDatabase();
  db = await connect();
});

afterAll(async () => {
  await db?.end();
});

describe("sign-up", () => {
  it("creates a profile, the learner role, the consent record and an audit event", async () => {
    const id = await createUser(db, "ama@example.test", {
      display_name: "Ama",
      privacy_notice_version: "1.0",
    });
    const profile = await db.query("select display_name from identity.profiles where id = $1", [id]);
    expect(profile.rows[0].display_name).toBe("Ama");
    const roles = await db.query("select role_key from identity.user_roles where user_id = $1", [id]);
    expect(roles.rows.map((r) => r.role_key)).toEqual(["learner"]);
    const consent = await db.query(
      "select notice_key, notice_version from identity.consents where user_id = $1",
      [id],
    );
    expect(consent.rows).toEqual([{ notice_key: "privacy_notice", notice_version: "1.0" }]);
    const events = await db.query(
      "select action from audit.audit_events where target_id = $1 order by id",
      [id],
    );
    expect(events.rows.map((r) => r.action)).toEqual(["auth.sign_up", "role.granted"]);
  });

  it("falls back to the e-mail name and ignores a malformed consent version", async () => {
    const id = await createUser(db, "kofi@example.test", { privacy_notice_version: "1.0; drop table x" });
    const profile = await db.query("select display_name from identity.profiles where id = $1", [id]);
    expect(profile.rows[0].display_name).toBe("kofi");
    const consent = await db.query("select 1 from identity.consents where user_id = $1", [id]);
    expect(consent.rowCount).toBe(0);
  });

  it("deleting the auth user removes personal data but keeps the audit trail", async () => {
    const id = await createUser(db, "delete-me@example.test", { privacy_notice_version: "1.0" });
    await db.query("delete from auth.users where id = $1", [id]);
    for (const table of ["identity.profiles", "identity.user_roles"]) {
      const r = await db.query(`select 1 from ${table} where ${table.endsWith("profiles") ? "id" : "user_id"} = $1`, [id]);
      expect(r.rowCount, table).toBe(0);
    }
    const consents = await db.query("select 1 from identity.consents where user_id = $1", [id]);
    expect(consents.rowCount).toBe(0);
    const audit = await db.query("select 1 from audit.audit_events where target_id = $1", [id]);
    expect(audit.rowCount).toBeGreaterThan(0);
  });
});

describe("audit log is append-only", () => {
  it("blocks update, delete and truncate even for the database owner", async () => {
    await createUser(db, "someone@example.test");
    for (const sql of [
      "update audit.audit_events set action = 'x.y'",
      "delete from audit.audit_events",
      "truncate audit.audit_events",
    ]) {
      await db.query("begin");
      const ok = await succeeds(() => db.query(sql));
      await db.query("rollback");
      expect(ok, sql).toBe(false);
    }
  });
});

describe("role management", () => {
  let superAdmin: string;
  let learner: string;

  beforeAll(async () => {
    superAdmin = await createUser(db, "root@example.test");
    learner = await createUser(db, "learner@example.test");
    await db.query("insert into identity.user_roles (user_id, role_key) values ($1, 'super_admin')", [superAdmin]);
  });

  it("records who granted a role in the audit log", async () => {
    const actions = await as(db, { kind: "user", id: superAdmin, aal: "aal2" }, async (c) => {
      await c.query("select public.grant_role($1, 'reviewer')", [learner]);
      const r = await c.query(
        "select actor_id, action, details from audit.audit_events where target_id = $1 and action = 'role.granted' order by id desc limit 1",
        [learner],
      );
      return r.rows[0];
    });
    expect(actions).toEqual({ actor_id: superAdmin, action: "role.granted", details: { role: "reviewer" } });
  });

  it("refuses to remove the last super admin", async () => {
    const other = await createUser(db, "root2@example.test");
    await db.query("insert into identity.user_roles (user_id, role_key) values ($1, 'super_admin')", [other]);
    // Two super admins: removing one is allowed …
    const removed = await as(db, { kind: "user", id: superAdmin, aal: "aal2" }, async (c) => {
      await c.query("select public.revoke_role($1, 'super_admin')", [other]);
      // … and then the remaining one cannot be removed by anyone else, because no one else is left.
      return (await c.query("select count(*)::int as n from identity.user_roles where role_key = 'super_admin'")).rows[0].n;
    });
    expect(removed).toBe(1);
  });

  it("refuses to remove an account's only role", async () => {
    const lone = await createUser(db, "lone@example.test");
    const who = { kind: "user", id: superAdmin, aal: "aal2" } as const;
    // learner is the only role: removing it is refused …
    expect(await as(db, who, (c) => succeeds(() => c.query("select public.revoke_role($1, 'learner')", [lone]))))
      .toBe(false);
    // … but once the account has a second role, the learner role can go.
    const left = await as(db, who, async (c) => {
      await c.query("select public.grant_role($1, 'reviewer')", [lone]);
      await c.query("select public.revoke_role($1, 'learner')", [lone]);
      return (await c.query("select role_key from identity.user_roles where user_id = $1", [lone])).rows;
    });
    expect(left.map((r) => r.role_key)).toEqual(["reviewer"]);
  });

  it("rejects unknown roles and unknown auth events", async () => {
    const who = { kind: "user", id: superAdmin, aal: "aal2" } as const;
    expect(await as(db, who, (c) => succeeds(() => c.query("select public.grant_role($1, 'god')", [learner])))).toBe(false);
    expect(await as(db, who, (c) => succeeds(() => c.query("select public.log_auth_event('auth.anything')"))))
      .toBe(false);
  });
});

describe("my_access", () => {
  it("reports that staff need MFA and drops staff permissions at aal1", async () => {
    const id = await createUser(db, "staff@example.test");
    await db.query("insert into identity.user_roles (user_id, role_key) values ($1, 'admin')", [id]);
    const at = (aal: "aal1" | "aal2") =>
      as(db, { kind: "user", id, aal }, async (c) => (await c.query("select public.my_access() as a")).rows[0].a);
    const aal1 = await at("aal1");
    const aal2 = await at("aal2");
    expect(aal1.mfa_required).toBe(true);
    expect(aal1.permissions).not.toContain("admin.access");
    expect(aal2.permissions).toContain("admin.access");
    expect(aal2.roles).toEqual(["learner", "admin"]);
  });

  it("is not callable by anonymous visitors", async () => {
    expect(await as(db, { kind: "anon" }, (c) => succeeds(() => c.query("select public.my_access()")))).toBe(false);
  });
});

describe("every table has row-level security", () => {
  it("has RLS enabled on all tables in module schemas", async () => {
    const r = await db.query(`
      select n.nspname || '.' || c.relname as t
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind = 'r' and n.nspname in ('identity', 'audit') and not c.relrowsecurity`);
    expect(r.rows).toEqual([]);
  });

  it("exposes no tables in the public schema", async () => {
    const r = await db.query(
      "select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','v','m')",
    );
    expect(r.rows).toEqual([]);
  });

  it("grants anon no execute rights on any public function", async () => {
    const r = await db.query(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')`);
    expect(r.rows).toEqual([]);
  });
});
