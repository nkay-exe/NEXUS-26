// Browser test of the Knowledge Core: register a source, upload, review, approve, search, evaluate.
// Needs `npx supabase start` and the app on APP_URL. Run: npm run test:e2e:knowledge
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { BASE, CHROME, createStaff, step } from "./helpers.mjs";

const shots = process.argv[2] ?? "e2e/screenshots";
mkdirSync(shots, { recursive: true });
const stamp = Date.now();

// TEST FIXTURE ONLY: written for this test, not reviewed course content.
const SAMPLE = `# IPv4 subnetting (test fixture)

Subnetting divides one IPv4 network into smaller networks.

## Prefix length

The prefix length says how many leading bits are the network part.

| Prefix | Addresses | Usable hosts |
| --- | --- | --- |
| /24 | 256 | 254 |
| /26 | 64 | 62 |
| /30 | 4 | 2 |

Page 2 of 7

## Configuring an interface

\`\`\`
Router(config)# interface GigabitEthernet0/0
Router(config-if)# ip address 192.168.10.1 255.255.255.192
\`\`\`

1. Enter global configuration mode.
2. Select the interface.
3. Assign the address and mask.
`;

const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
const errors = [];
page.on("console", (m) => { if (/Content Security Policy|Refused to/.test(m.text())) errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(e.message));

await createStaff(page, `kadmin${stamp}@example.test`, "Str0ngPassword!", "super_admin");
step("super admin signed in with MFA");

await page.goto(BASE + "/admin/knowledge/sources");
await page.getByLabel("Name").fill(`Test fixture source ${stamp}`);
await page.getByLabel("Publisher").fill("NEXUS 26 test suite");
await page.getByLabel("Kind of source").selectOption("official");
await page.getByLabel("Licence", { exact: true }).selectOption("cc_by");
await page.getByRole("button", { name: "Register source" }).click();
await page.getByText("Third-party sources need a link to their licence.").waitFor();
step("source without a licence link is refused");
await page.getByLabel("Licence link").fill("https://creativecommons.org/licenses/by/4.0/");
await page.getByRole("button", { name: "Register source" }).click();
await page.getByText("Source registered.").waitFor();
await page.screenshot({ path: `${shots}/k01-sources.png`, fullPage: true });
step("source registered with licence");

await page.goto(BASE + "/admin/knowledge/upload");
await page.getByLabel("Source").selectOption({ label: `Test fixture source ${stamp}` });
await page.getByLabel("Title").fill("IPv4 subnetting basics");
await page.getByLabel("Topic").fill("IP addressing");
await page.getByLabel("…or paste the text").fill(SAMPLE);
await page.getByRole("button", { name: "Upload and process" }).click();
await page.waitForURL(/\/admin\/knowledge\/versions\//);
await page.getByText("Processed, awaiting review").first().waitFor();
await page.getByText(/Removed 1 line/).waitFor();
await page.screenshot({ path: `${shots}/k02-version-processed.png`, fullPage: true });
const chunks = await page.locator("article").count();
if (chunks !== 3) throw new Error(`expected 3 chunks, got ${chunks}`);
const codeChunk = await page.locator("article", { hasText: "ip address 192.168.10.1" }).innerText();
if (!codeChunk.includes("3. Assign the address and mask.")) throw new Error("code and procedure split apart");
step("document split into 3 heading-based chunks; page number removed; code + procedure kept together");

await page.goto(BASE + "/admin/knowledge/search?q=usable+hosts+%2F26");
await page.getByText("No approved passages match.").waitFor();
step("unreviewed content is not searchable");

await page.goBack();
await page.getByRole("button", { name: "Mark as human-reviewed" }).click();
await page.getByText("Write what you checked").waitFor();
await page.getByLabel("What did you check?").fill("Table and command block intact; values checked against RFC 4632.");
await page.getByRole("button", { name: "Mark as human-reviewed" }).click();
await page.getByText("Human-reviewed, awaiting approval").first().waitFor();
await page.getByRole("button", { name: "Approve for search" }).click();
await page.getByText("Approved under").waitFor();
await page.screenshot({ path: `${shots}/k03-version-approved.png` });
step("reviewed with a note, then approved");

await page.goto(BASE + "/admin/knowledge/search?q=How+many+usable+hosts+are+in+a+%2F26%3F");
await page.getByText("Source: IPv4 subnetting basics v1").first().waitFor();
await page.screenshot({ path: `${shots}/k04-search.png`, fullPage: true });
step("approved content is searchable, with its citation");

await page.goto(BASE + "/admin/knowledge/eval");
await page.getByLabel("Learner question").fill("How many usable hosts does a /26 have?");
await page.getByLabel("Phrase the right passage contains").fill("| /26 | 64 | 62 |");
await page.getByRole("button", { name: "Add question" }).click();
await page.getByText("Question added.").waitFor();
await page.getByLabel("Learner question").fill("What is OSPF area zero?");
await page.getByLabel("Phrase the right passage contains").fill("backbone area");
await page.getByRole("button", { name: "Add question" }).click();
await page.getByText("Question added.").waitFor();
await page.getByRole("button", { name: /Run evaluation/ }).click();
await page.getByText("50%").waitFor();
await page.screenshot({ path: `${shots}/k05-eval.png`, fullPage: true });
step("evaluation run: 1 of 2 found (the OSPF question has no approved source, as expected)");

// Own content: the same person cannot approve until 48 hours after their review.
await page.goto(BASE + "/admin/knowledge/sources");
await page.getByLabel("Name").fill(`Our lessons ${stamp}`);
await page.getByLabel("Publisher").fill("NEXUS 26");
await page.getByLabel("Kind of source").selectOption("own");
await page.getByLabel("Licence", { exact: true }).selectOption("own_content");
await page.getByRole("button", { name: "Register source" }).click();
await page.getByText("Source registered.").waitFor();
await page.goto(BASE + "/admin/knowledge/upload");
await page.getByLabel("Source").selectOption({ label: `Our lessons ${stamp}` });
await page.getByLabel("Title").fill("Lesson draft: binary to decimal");
await page.getByLabel("Topic").fill("IP addressing");
await page.getByLabel("…or paste the text").fill("# Binary\n\nTest fixture: 11000000 in binary is 192 in decimal.");
await page.getByRole("button", { name: "Upload and process" }).click();
await page.waitForURL(/\/admin\/knowledge\/versions\//);
await page.getByLabel("What did you check?").fill("Checked the conversion by hand.");
await page.getByRole("button", { name: "Mark as human-reviewed" }).click();
await page.getByText("Human-reviewed, awaiting approval").first().waitFor();
await page.getByText(/after a re-read at least 48 hours after your review/).waitFor();
await page.screenshot({ path: `${shots}/k06-own-content-cooling-off.png` });
step("own content: same-person approval blocked until the 48-hour re-read");

await page.goto(BASE + "/admin/knowledge?status=all");
await page.screenshot({ path: `${shots}/k07-queue.png`, fullPage: true });

await page.goto(BASE + "/admin/audit");
await page.getByText("knowledge.approved").first().waitFor();
step("audit log records knowledge approvals");

console.log("CSP/page errors:", errors.length ? errors : "none");
await browser.close();
if (errors.length) process.exit(1);
