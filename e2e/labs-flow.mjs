// Browser test of the network labs: a learner builds and pings in each lab, answers the questions,
// saves, and finds the work restored after a reload. Takes screenshots along the way.
// Needs `npx supabase start`, the migrations applied and the app on APP_URL.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { BASE, CHROME, confirmationLink, step } from "./helpers.mjs";

const shots = process.argv[2] ?? "e2e/screenshots";
mkdirSync(shots, { recursive: true });
const stamp = Date.now();

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ["--no-sandbox"],
});
const errors = [];
const page = await (
  await browser.newContext({ viewport: { width: 1440, height: 1000 } })
).newPage();
page.on("console", (m) => {
  if (/Content Security Policy|Refused to/.test(m.text()))
    errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(e.message));

const email = `labs${stamp}@example.test`;
await page.goto(BASE + "/signup");
await page.getByLabel("Display name").fill("Kofi");
await page.getByLabel("E-mail").fill(email);
await page.getByLabel("Password").fill("Str0ngPassword!");
await page.getByLabel(/privacy notice/).check();
await page.getByLabel("I am 18 or older.").check();
await page.getByRole("button", { name: "Create account" }).click();
await page.getByText("Check your inbox").waitFor();
await page.goto(await confirmationLink(email));
await page.waitForURL(/\/dashboard/);
step("learner signed up");

await page.goto(BASE + "/labs");
await page.getByText("Not started").first().waitFor();
await page.screenshot({ path: `${shots}/n01-labs-index.png` });
step("labs index lists the labs");

const device = (name) =>
  page.getByRole("button", {
    name: new RegExp(`^(PC|Switch|Router) ${name}\\b`),
  });
const tab = (name) => page.getByRole("tab", { name: new RegExp(name) });
async function setAddress(name, label, value) {
  await page.getByRole("radio", { name: "Select and move" }).click();
  await device(name).click();
  const field = page.getByLabel(label, { exact: true });
  await field.fill(value);
  await field.press("Enter");
}
async function pingAndWait(from, to) {
  await page.getByLabel("Ping from").selectOption({ label: from });
  await page.getByLabel("to", { exact: true }).selectOption({ label: to });
  await page.getByRole("button", { name: "Send ping" }).click();
}
const finished = () =>
  page
    .locator('[role="status"]')
    .filter({ hasText: /worked|No reply|unreachable|TTL/ })
    .first()
    .waitFor({ timeout: 30000 });
async function answer(prompt, choice) {
  await page.getByRole("group", { name: prompt }).getByLabel(choice).check();
}

// Lab 1: first network.
await page.goto(BASE + "/labs/first-network");
await page.getByRole("radio", { name: "Connect cable" }).click();
await device("PC1").click();
await device("SW1").click();
await device("PC2").click();
await device("SW1").click();
await setAddress("PC1", "IPv4 address", "192.168.1.10/24");
await setAddress("PC2", "IPv4 address", "192.168.1.20/24");
await page.getByRole("radio", { name: "Select and move" }).click();
await device("SW1").click();
await pingAndWait("PC1", "PC2 (192.168.1.20)");
await page.waitForTimeout(1300);
await page.screenshot({ path: `${shots}/n02-first-network-arp-flood.png` });
await page.getByRole("button", { name: "Skip to end" }).click();
await finished();
await page.screenshot({ path: `${shots}/n03-first-network-done.png` });
await tab("Device").click();
await page.getByText("MAC address table").waitFor();
await page.screenshot({ path: `${shots}/n04-first-network-mac-table.png` });
await tab("Tasks").click();
await page.getByText("Tasks 3/3").waitFor();
await answer(
  "Why could PC1 reach PC2 without any router?",
  "Both PCs are on the same subnet, so PC1 sends directly to PC2",
);
await answer(
  "What was the very first frame PC1 sent, and why?",
  "An ICMP echo request, straight to PC2's MAC",
);
await page.getByRole("button", { name: "Check answers and save" }).click();
await page.getByText("Not quite.").waitFor();
await page.screenshot({ path: `${shots}/n05-first-network-graded.png` });
await answer(
  "What was the very first frame PC1 sent, and why?",
  "A broadcast ARP request, because PC1 didn't yet know PC2's MAC address",
);
await page.waitForTimeout(1100);
await page.getByRole("button", { name: "Check answers and save" }).click();
await page.getByText("Lab complete. Your work is saved.").waitFor();
step("first-network: cabled, addressed, pinged, answered and completed");

await page.reload();
await page.getByText("Tasks 3/3").waitFor();
await page.getByText("192.168.1.20/24").first().waitFor();
step("first-network: work restored after reload");

// Lab 2: MAC learning.
await page.goto(BASE + "/labs/mac-learning");
await pingAndWait("PC1", "PC2 (10.0.0.12)");
await page.getByRole("button", { name: "Skip to end" }).click();
await finished();
await pingAndWait("PC3", "PC1 (10.0.0.11)");
await page.getByRole("button", { name: "Skip to end" }).click();
await page.getByRole("radio", { name: "Select and move" }).click();
await device("SW1").click();
await page.screenshot({ path: `${shots}/n06-mac-learning-table.png` });
await pingAndWait("PC4", "PC2 (10.0.0.12)");
await page.getByRole("button", { name: "Skip to end" }).click();
await finished();
await tab("Tasks").click();
await page.getByText("Tasks 3/3").waitFor();
step("mac-learning: switch learned every PC");

// Lab 3: default gateway.
await page.goto(BASE + "/labs/default-gateway");
await pingAndWait("PC1", "PC2 (192.168.2.20)");
await page.getByRole("button", { name: "Skip to end" }).click();
await page
  .getByText(/no default gateway/)
  .first()
  .waitFor();
await page.screenshot({ path: `${shots}/n07-gateway-fails.png` });
await setAddress("PC1", "Default gateway", "192.168.1.1");
await setAddress("PC2", "Default gateway", "192.168.2.1");
await device("R1").click();
await page.getByText("read-only").waitFor();
await pingAndWait("PC1", "PC2 (192.168.2.20)");
await page.waitForTimeout(4200);
await page.screenshot({ path: `${shots}/n08-gateway-crossing-router.png` });
await page.getByRole("button", { name: "Skip to end" }).click();
await page
  .getByText("Reply from 192.168.2.20. The ping worked.")
  .first()
  .waitFor();
await page.screenshot({ path: `${shots}/n09-gateway-works.png` });
await tab("Tasks").click();
await page.getByText("Tasks 3/3").waitFor();
step("default-gateway: fails without gateways, works with them");

await page.goto(BASE + "/labs");
await page.getByText("Complete").first().waitFor();
await page.getByText("3 of 6 done").first().waitFor();
await page.waitForTimeout(600);
await page.screenshot({ path: `${shots}/n10-labs-index-progress.png` });
step("labs index shows progress");

// Phone width.
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(BASE + "/labs/default-gateway");
await page.screenshot({ path: `${shots}/n11-mobile.png`, fullPage: true });

await browser.close();
if (errors.length) {
  console.error(errors);
  process.exit(1);
}
console.log("labs flow passed");
