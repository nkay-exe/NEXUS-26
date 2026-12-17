import { createHmac } from "node:crypto";
import { execSync } from "node:child_process";

export const BASE = process.env.APP_URL ?? "http://localhost:3000";
export const MAIL = "http://127.0.0.1:54324";
export const CHROME = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";

function b32(s) {
  const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of s.replace(/=+$/, "")) bits += a.indexOf(c).toString(2).padStart(5, "0");
  return Buffer.from((bits.match(/.{8}/g) || []).map((b) => parseInt(b, 2)));
}

export function totp(secret, t = Date.now()) {
  const c = Buffer.alloc(8);
  c.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const h = createHmac("sha1", b32(secret)).update(c).digest();
  const o = h[h.length - 1] & 15;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1e6).toString().padStart(6, "0");
}

/** Runs SQL on the local Supabase database as its owner (test setup only). */
export const sql = (q) =>
  execSync(
    `docker run --rm --network host postgres:17 psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -At -c "${q}"`,
  )
    .toString()
    .trim();

export async function confirmationLink(to) {
  for (let i = 0; i < 40; i++) {
    const l = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + to)}`)).json();
    const id = l.messages?.[0]?.ID;
    if (id) {
      const m = await (await fetch(`${MAIL}/api/v1/message/${id}`)).json();
      const r = /href="([^"]*auth\/confirm[^"]*)"/.exec(m.HTML);
      if (r) return r[1].replaceAll("&amp;", "&");
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("no mail");
}

/** Signs up, confirms, grants `role`, enrols MFA. Returns the TOTP secret. */
export async function createStaff(page, email, password, role) {
  await page.goto(BASE + "/signup");
  await page.getByLabel("Display name").fill(role);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByLabel(/privacy notice/).check();
  await page.getByLabel("I am 18 or older.").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText("Check your inbox").waitFor();
  await page.goto(await confirmationLink(email));
  await page.waitForURL(/\/dashboard/);
  sql(`insert into identity.user_roles (user_id, role_key) select id, '${role}' from auth.users where email = '${email}'`);
  await page.goto(BASE + "/auth/mfa?next=/admin");
  await page.getByRole("button", { name: "Set up authenticator app" }).click();
  await page.getByText("Can’t scan?").click();
  const secret = (await page.locator("details code").innerText()).trim();
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Verify" }).click();
  await page.waitForURL((u) => new URL(u).pathname === "/admin");
  return secret;
}

export const step = (s) => console.log("✓", s);
