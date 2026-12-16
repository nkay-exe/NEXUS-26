/**
 * End-to-end checks against a running local Supabase stack (`npx supabase start`):
 * real Auth (sign-up, e-mail confirmation, MFA) and the real Data API.
 *
 * Opt-in: runs only when SUPABASE_INTEGRATION=1, because it needs Docker.
 *   SUPABASE_INTEGRATION=1 npm run test:integration
 */
import { createHmac } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const enabled = process.env.SUPABASE_INTEGRATION === "1";
const API = process.env.SUPABASE_API_URL ?? "http://127.0.0.1:54321";
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MAIL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of input.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, "0");
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((b) => parseInt(b, 2)));
}

function totp(secret: string, at = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const h = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

async function latestTokenHash(email: string): Promise<{ hash: string; type: string }> {
  for (let i = 0; i < 20; i++) {
    const list = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    const id = list.messages?.[0]?.ID;
    if (id) {
      const msg = await (await fetch(`${MAIL}/api/v1/message/${id}`)).json();
      const m = /token_hash=([^&"]+)&(?:amp;)?type=([a-z_]+)/.exec(msg.HTML ?? msg.Text);
      if (m) return { hash: m[1], type: m[2] };
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no e-mail for ${email}`);
}

const client = () =>
  createClient(API, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

describe.skipIf(!enabled)("Supabase integration", () => {
  let db: Client;
  const stamp = Date.now();
  const learnerEmail = `learner${stamp}@example.test`;
  const adminEmail = `admin${stamp}@example.test`;
  const password = "Str0ngPassword!";
  let learner: SupabaseClient;
  let admin: SupabaseClient;
  let learnerId = "";

  async function signUpAndConfirm(email: string, name: string): Promise<SupabaseClient> {
    const c = client();
    const { error } = await c.auth.signUp({
      email,
      password,
      options: { data: { display_name: name, privacy_notice_version: "0.1-draft" } },
    });
    expect(error).toBeNull();
    // Before confirmation, sign-in is refused.
    const early = await c.auth.signInWithPassword({ email, password });
    expect(early.error?.code).toBe("email_not_confirmed");
    const { hash, type } = await latestTokenHash(email);
    const verified = await c.auth.verifyOtp({ token_hash: hash, type: type as "email" });
    expect(verified.error).toBeNull();
    return c;
  }

  beforeAll(async () => {
    db = new Client({ connectionString: DB });
    await db.connect();
    learner = await signUpAndConfirm(learnerEmail, "Learner");
    admin = await signUpAndConfirm(adminEmail, "Admin");
    learnerId = (await learner.auth.getUser()).data.user!.id;
  });

  afterAll(async () => {
    await db?.end();
  });

  it("rejects weak passwords", async () => {
    const { error } = await client().auth.signUp({ email: `weak${stamp}@example.test`, password: "password" });
    expect(error?.code).toBe("weak_password");
  });

  it("creates profile, learner role and consent on sign-up", async () => {
    const { data, error } = await learner.rpc("my_access");
    expect(error).toBeNull();
    expect(data).toMatchObject({ display_name: "Learner", roles: ["learner"], aal: "aal1", mfa_required: false });
    const consent = await db.query("select notice_version from identity.consents where user_id = $1", [learnerId]);
    expect(consent.rows).toEqual([{ notice_version: "0.1-draft" }]);
  });

  it("does not expose module tables through the Data API", async () => {
    const r = await learner.schema("identity" as never).from("profiles").select("*");
    expect(r.error).not.toBeNull();
  });

  it("refuses admin functions to anonymous and learner sessions", async () => {
    expect((await client().rpc("my_access")).error).not.toBeNull();
    expect((await learner.rpc("admin_list_users")).error?.code).toBe("42501");
  });

  it("keeps staff rights off until MFA, then turns them on at aal2", async () => {
    const adminId = (await admin.auth.getUser()).data.user!.id;
    await db.query("insert into identity.user_roles (user_id, role_key) values ($1, 'admin')", [adminId]);
    await admin.auth.refreshSession();

    const before = await admin.rpc("my_access");
    expect(before.data).toMatchObject({ aal: "aal1", mfa_required: true });
    expect(before.data.permissions).not.toContain("users.read");
    expect((await admin.rpc("admin_list_users")).error?.code).toBe("42501");

    const enrolled = await admin.auth.mfa.enroll({ factorType: "totp", friendlyName: "test" });
    expect(enrolled.error).toBeNull();
    const wrong = await admin.auth.mfa.challengeAndVerify({ factorId: enrolled.data!.id, code: "000000" });
    expect(wrong.error).not.toBeNull();
    const ok = await admin.auth.mfa.challengeAndVerify({
      factorId: enrolled.data!.id,
      code: totp(enrolled.data!.totp.secret),
    });
    expect(ok.error).toBeNull();

    const after = await admin.rpc("my_access");
    expect(after.data).toMatchObject({ aal: "aal2" });
    expect(after.data.permissions).toEqual(expect.arrayContaining(["admin.access", "users.read", "audit.read"]));

    const users = await admin.rpc("admin_list_users");
    expect(users.error).toBeNull();
    expect(users.data.map((u: { email: string }) => u.email)).toContain(learnerEmail);

    // Admin may grant reviewer but not admin.
    expect((await admin.rpc("grant_role", { p_user: learnerId, p_role: "reviewer" })).error).toBeNull();
    expect((await admin.rpc("grant_role", { p_user: learnerId, p_role: "admin" })).error?.code).toBe("42501");

    const audit = await admin.rpc("admin_list_audit_events", { p_limit: 20 });
    expect(audit.error).toBeNull();
    const actions = audit.data.map((e: { action: string }) => e.action);
    expect(actions).toEqual(expect.arrayContaining(["role.granted", "auth.sign_up"]));
  });

  it("the audit log cannot be edited even with the database owner", async () => {
    await expect(db.query("delete from audit.audit_events")).rejects.toThrow(/append-only/);
  });
});
