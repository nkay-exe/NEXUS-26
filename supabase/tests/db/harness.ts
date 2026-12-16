import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

const ROOT = join(__dirname, "..", "..");
export const MIGRATIONS_DIR = join(ROOT, "migrations");
const SHIM = join(__dirname, "..", "supabase-shim.sql");

const adminUrl = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/postgres";
export const TEST_DB = "nexus_test";

function withDb(url: string, db: string) {
  const u = new URL(url);
  u.pathname = `/${db}`;
  return u.toString();
}

/** Drops and recreates the test database, then applies the shim and every migration in order. */
export async function resetDatabase(): Promise<void> {
  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`drop database if exists ${TEST_DB} with (force)`);
  await admin.query(`create database ${TEST_DB}`);
  await admin.end();

  const client = new Client({ connectionString: withDb(adminUrl, TEST_DB) });
  await client.connect();
  await client.query(readFileSync(SHIM, "utf8"));
  for (const file of readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort()) {
    await client.query(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
  }
  await client.end();
}

export async function connect(): Promise<Client> {
  const client = new Client({ connectionString: withDb(adminUrl, TEST_DB) });
  await client.connect();
  return client;
}

export type Principal =
  | { kind: "anon" }
  | { kind: "user"; id: string; aal: "aal1" | "aal2" };

/**
 * Runs `fn` inside a transaction as the given principal, exactly as the
 * Supabase Data API would (role switch + JWT claims), then rolls back so every
 * check starts from the same state.
 */
export async function as<T>(client: Client, who: Principal, fn: (c: Client) => Promise<T>): Promise<T> {
  await client.query("begin");
  try {
    if (who.kind === "anon") {
      await client.query("set local role anon");
      await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "anon" })]);
    } else {
      await client.query("set local role authenticated");
      await client.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: who.id, role: "authenticated", aal: who.aal }),
      ]);
    }
    return await fn(client);
  } finally {
    await client.query("rollback");
  }
}

/** Returns true if `fn` completes without a database error. */
export async function succeeds(fn: () => Promise<unknown>): Promise<boolean> {
  try {
    await fn();
    return true;
  } catch {
    return false;
  }
}

export async function createUser(client: Client, email: string, meta: Record<string, unknown> = {}): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    "insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id",
    [email, JSON.stringify(meta)],
  );
  return rows[0].id;
}
