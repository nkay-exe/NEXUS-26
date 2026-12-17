// Browser smoke test of the Phase 2 flow against `npx supabase start` + `npm run build && npm start`.
// Creates a user, makes it super admin via SQL (needs Docker for psql), and walks sign-up -> MFA -> admin.
// Run: npm run test:e2e   (set CHROME_PATH if Chrome is elsewhere)
import { chromium } from "playwright-core";
import { createHmac } from "node:crypto";
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
const MAIL = "http://127.0.0.1:54324";
const stamp = Date.now();
const email = `kwakye${stamp}@example.test`;
const password = "Str0ngPassword!";
const shots = process.argv[2] ?? "e2e/screenshots";
mkdirSync(shots, { recursive: true });

function b32(s){const a="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";let bits="";for(const c of s.replace(/=+$/,""))bits+=a.indexOf(c).toString(2).padStart(5,"0");return Buffer.from((bits.match(/.{8}/g)||[]).map(b=>parseInt(b,2)));}
function totp(secret,t=Date.now()){const c=Buffer.alloc(8);c.writeBigUInt64BE(BigInt(Math.floor(t/30000)));const h=createHmac("sha1",b32(secret)).update(c).digest();const o=h[h.length-1]&15;return((h.readUInt32BE(o)&0x7fffffff)%1e6).toString().padStart(6,"0");}
const sql = (q) => execSync(`docker run --rm --network host postgres:17 psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -At -c "${q}"`).toString().trim();
async function link(to){for(let i=0;i<40;i++){const l=await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:"+to)}`)).json();const id=l.messages?.[0]?.ID;if(id){const m=await (await fetch(`${MAIL}/api/v1/message/${id}`)).json();const r=/href="([^"]*auth\/confirm[^"]*)"/.exec(m.HTML);if(r)return r[1].replaceAll("&amp;","&");}await new Promise(r=>setTimeout(r,250));}throw new Error("no mail");}
const step = (s) => console.log("✓", s);

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
const cspErrors = [];
page.on("console", (m) => { if (/Content Security Policy|Refused to/.test(m.text())) cspErrors.push(m.text()); });
page.on("pageerror", (e) => cspErrors.push("pageerror: " + e.message));

await page.goto(BASE + "/");
await page.screenshot({ path: `${shots}/01-home.png` });

await page.goto(BASE + "/signup");
await page.getByRole("button", { name: "Create account" }).click();
await page.getByText("Please fix the highlighted fields.").waitFor();
await page.screenshot({ path: `${shots}/02-signup-validation.png` });
step("sign-up form shows validation errors");

await page.getByLabel("Display name").fill("Kwakye");
await page.getByLabel("E-mail").fill(email);
await page.getByLabel("Password").fill(password);
await page.getByLabel(/privacy notice/).check();
await page.getByLabel("I am 18 or older.").check();
await page.getByRole("button", { name: "Create account" }).click();
await page.getByText("Check your inbox").waitFor();
step("sign-up accepted, confirmation e-mail requested");

await page.goto(BASE + "/login");
await page.getByLabel("E-mail").fill(email);
await page.getByLabel("Password").fill(password);
await page.getByRole("button", { name: "Sign in" }).click();
await page.getByText(/not confirmed yet/).waitFor();
step("sign-in refused before e-mail confirmation");

const confirm = await link(email);
await page.goto(confirm);
await page.waitForURL(/\/dashboard/);
await page.getByText("Welcome, Kwakye").waitFor();
await page.screenshot({ path: `${shots}/03-dashboard.png` });
step("confirmation link signs in and opens the dashboard");

const resp = await page.goto(BASE + "/admin");
console.log("  learner opening /admin ->", resp.status());
if (resp.status() !== 404) throw new Error("learner reached admin");
step("learner gets 404 on /admin");

sql(`insert into identity.user_roles (user_id, role_key) select id, 'super_admin' from auth.users where email = '${email}'`);
await page.goto(BASE + "/dashboard");
await page.getByText("two-step verification").first().waitFor();
await page.screenshot({ path: `${shots}/04-staff-needs-mfa.png` });
step("new super admin sees MFA prompt; staff rights inactive");
await page.goto(BASE + "/admin");
if (!/\/auth\/mfa/.test(page.url())) throw new Error("admin without MFA not redirected: " + page.url());
step("super admin without MFA redirected from /admin to MFA setup");

await page.getByRole("button", { name: "Set up authenticator app" }).click();
await page.getByAltText("QR code for your authenticator app").waitFor();
await page.screenshot({ path: `${shots}/05-mfa-enroll.png` });
await page.getByText("Can’t scan?").click();
const secret = (await page.locator("details code").innerText()).trim();
await page.getByLabel("6-digit code").fill("000000");
await page.getByRole("button", { name: "Verify" }).click();
await page.getByText("That code did not match").waitFor();
step("wrong MFA code rejected");
await page.getByLabel("6-digit code").fill(totp(secret));
await page.getByRole("button", { name: "Verify" }).click();
await page.waitForURL((u) => new URL(u).pathname === "/admin");
await page.screenshot({ path: `${shots}/06-admin.png` });
step("MFA enrolled; admin area opens");

const other = `other${stamp}@example.test`;
sql(`insert into auth.users (id, email, instance_id, aud, role) values (gen_random_uuid(), '${other}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated')`);
await page.goto(BASE + "/admin/users");
const row = page.locator("tr", { hasText: other }).first();
await row.getByLabel("Role").selectOption("reviewer");
await row.getByRole("button", { name: "Grant" }).click();
await row.getByText("Role granted.").waitFor();
await page.screenshot({ path: `${shots}/07-users-roles.png` });
step("granted reviewer role to another user");

await page.goto(BASE + "/admin/audit");
await page.getByText("role.granted").first().waitFor();
await page.getByText("auth.mfa_enrolled").first().waitFor();
await page.screenshot({ path: `${shots}/08-audit-log.png`, fullPage: true });
step("audit log shows role grant and MFA enrollment");

// Sign out lives in the account menu.
await page.getByRole("button", { name: "Account menu" }).click();
await page.getByRole("button", { name: "Sign out" }).click();
await page.waitForURL(BASE + "/");
await page.goto(BASE + "/login?next=/admin");
await page.getByLabel("E-mail").fill(email);
await page.getByLabel("Password").fill(password);
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL(/\/auth\/mfa/);
await page.getByRole("heading", { name: "Enter your verification code" }).waitFor();
await page.screenshot({ path: `${shots}/09-mfa-challenge.png` });
await new Promise((r) => setTimeout(r, Math.max(0, 30000 - (Date.now() % 30000)) + 500)); // fresh TOTP window (codes are single-use)
await page.getByLabel("6-digit code").fill(totp(secret));
await page.getByRole("button", { name: "Verify" }).click();
await page.waitForURL((u) => new URL(u).pathname === "/admin");
step("sign-in again requires MFA code, then admin opens");

console.log("CSP/page errors:", cspErrors.length ? cspErrors : "none");
await browser.close();
