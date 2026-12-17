// Browser test of the first course: import, review and approve, then learn as a learner
// (lesson, quiz, manual completion, subnetting lab, dashboard progress).
// Needs `npx supabase start`, the migrations applied and the app on APP_URL.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { BASE, CHROME, confirmationLink, createStaff, sql, step } from "./helpers.mjs";

const shots = process.argv[2] ?? "e2e/screenshots";
mkdirSync(shots, { recursive: true });
const stamp = Date.now();

// Start from a clean course so the test can run repeatedly.
sql("delete from learning.courses where slug = 'network-fundamentals'");
sql("update knowledge.sources set withdrawn_at = now() where name = 'NEXUS 26 original lessons' and withdrawn_at is null");

const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
const errors = [];
const watch = (page) => {
  page.on("console", (m) => { if (/Content Security Policy|Refused to/.test(m.text())) errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
};
const admin = await (await browser.newContext({ viewport: { width: 1100, height: 800 } })).newPage();
const learner = await (await browser.newContext({ viewport: { width: 1100, height: 800 } })).newPage();
watch(admin);
watch(learner);

await createStaff(admin, `cadmin${stamp}@example.test`, "Str0ngPassword!", "super_admin");
step("super admin signed in with MFA");

await admin.goto(BASE + "/admin/courses");
await admin.getByRole("button", { name: "Import from repository" }).click();
await admin.getByText("Imported. 8 lessons sent for review, 0 unchanged.").waitFor({ timeout: 30000 });
await admin.getByRole("button", { name: "Import from repository" }).click();
await admin.getByText("Imported. 0 lessons sent for review, 8 unchanged.").waitFor({ timeout: 30000 });
step("course imported: 8 lessons sent to review; re-import skips unchanged lessons");

// Learner signs up.
const learnerEmail = `learner${stamp}@example.test`;
await learner.goto(BASE + "/signup");
await learner.getByLabel("Display name").fill("Ama");
await learner.getByLabel("E-mail").fill(learnerEmail);
await learner.getByLabel("Password").fill("Str0ngPassword!");
await learner.getByLabel(/privacy notice/).check();
await learner.getByLabel("I am 18 or older.").check();
await learner.getByRole("button", { name: "Create account" }).click();
await learner.getByText("Check your inbox").waitFor();
await learner.goto(await confirmationLink(learnerEmail));
await learner.waitForURL(/\/dashboard/);
await learner.goto(BASE + "/courses");
await learner.getByText("No courses are published yet.").waitFor();
step("learner sees nothing before review");

// Review three lessons in the Knowledge Core.
const toApprove = ["The layered model", "Subnetting", "ARP: from IP address to MAC address"];
for (const title of toApprove) {
  await admin.goto(BASE + "/admin/courses");
  await admin.getByRole("row", { name: new RegExp(title.replace(/[:]/g, ".")) }).getByRole("link").click();
  await admin.waitForURL(/\/admin\/knowledge\/versions\//);
  await admin.getByLabel("What did you check?").fill("Read in full; facts checked against the cited RFCs.");
  await admin.getByRole("button", { name: "Mark as human-reviewed" }).click();
  await admin.getByText("Human-reviewed, awaiting approval").first().waitFor();
}
// Own content needs a second person or a re-read 48 hours later. Simulate the passage of time.
sql(
  "update knowledge.document_versions set reviewed_at = now() - interval '49 hours' where status = 'reviewed' and document_id in (select document_id from learning.lessons)",
);
for (const title of toApprove) {
  await admin.goto(BASE + "/admin/courses");
  await admin.getByRole("row", { name: new RegExp(title.replace(/[:]/g, ".")) }).getByRole("link").click();
  await admin.getByRole("button", { name: "Approve for search" }).click();
  await admin.getByText("Approved under").waitFor();
}
step("three lessons reviewed, then approved after the 48-hour re-read");

await admin.goto(BASE + "/admin/courses");
for (const title of ["The layered model", "Subnetting"]) {
  const row = admin.getByRole("row", { name: new RegExp(title) });
  await row.getByText("Review 5 questions").click();
  await row.getByRole("button", { name: `Approve the quiz for ${title}` }).click();
  await admin.getByRole("row", { name: new RegExp(title) }).getByText("✓ Approved (5)").waitFor();
}
await admin.screenshot({ path: `${shots}/c01-admin-courses.png`, fullPage: true });
step("two quizzes approved");

// Learner side.
await learner.goto(BASE + "/courses");
await learner.getByText("0 of 3").waitFor();
await learner.getByRole("link", { name: "Network Fundamentals" }).click();
await learner.getByRole("link", { name: "Start the course" }).waitFor();
const outline = await learner.locator("main li").count();
if (outline !== 3) throw new Error(`expected 3 live lessons in the outline, got ${outline}`);
await learner.screenshot({ path: `${shots}/c02-course-outline.png`, fullPage: true });
step("learner sees only the 3 approved lessons");

await learner.getByRole("link", { name: "Subnetting" }).click();
await learner.getByRole("heading", { name: "The block size method" }).waitFor();
await learner.getByRole("cell", { name: "192.168.50.128/26" }).waitFor();
await learner.screenshot({ path: `${shots}/c03-lesson.png`, fullPage: false });
const answers = {
  "What is the network address of 192.168.10.77/26?": "192.168.10.64",
  "What is the broadcast address of 10.20.37.5/20?": "10.20.47.255",
  "What is the longest prefix that fits 50 usable hosts?": "/26",
  "Which mask is /27?": "255.255.255.224",
  "Why can a /31 be used on a router-to-router link?": "RFC 3021 allows both addresses to be used on point-to-point links",
};
const wrong = {
  "What is the network address of 192.168.10.77/26?": "192.168.10.0",
  "Which mask is /27?": "255.255.255.192",
};
const answerQuiz = async (choice) => {
  for (const [prompt, right] of Object.entries(answers)) {
    const group = learner.getByRole("group", { name: new RegExp(prompt.replace(/[.?/]/g, "\\$&")) });
    await group.getByLabel(choice[prompt] ?? right).check();
  }
};
await answerQuiz(wrong);
await learner.getByRole("button", { name: "Submit answers" }).click();
await learner.getByText("3 of 5. Read the explanations below and try again.").waitFor();
await learner.getByText("A /26 has block size 64 in the fourth octet").waitFor();
await learner.screenshot({ path: `${shots}/c04-quiz-failed.png`, fullPage: true });
step("quiz scored 3 of 5: not passed, explanations shown");

await answerQuiz({});
await learner.getByRole("button", { name: "Submit again" }).click();
await learner.getByText("Passed: 5 of 5. Lesson complete.").waitFor();
step("quiz passed 5 of 5: lesson completed");

await learner.goto(BASE + "/courses/network-fundamentals/arp");
await learner.getByRole("button", { name: "Mark as complete" }).click();
await learner.getByText("✓ Completed").waitFor();
step("lesson without an approved quiz completed by hand");

await learner.goto(BASE + "/labs/subnetting");
await learner.getByLabel("Address and prefix").fill("10.20.37.5/20");
await learner.getByText("10.20.47.255").waitFor();
await learner.getByRole("button", { name: "Start practising" }).click();
await learner.getByLabel("Your answer").fill("yes");
await learner.getByRole("button", { name: "Check" }).click();
await learner.getByRole("status").filter({ hasText: /Correct\.|Not quite\./ }).waitFor();
await learner.getByRole("cell", { name: /of 1$/ }).waitFor();
await learner.screenshot({ path: `${shots}/c05-subnetting-lab.png`, fullPage: true });
step("subnetting lab: calculator works, answer checked on the server and recorded");

await learner.goto(BASE + "/dashboard");
await learner.getByText("2 of 3").waitFor();
await learner.screenshot({ path: `${shots}/c06-dashboard.png`, fullPage: true });
step("dashboard shows progress 2 of 3");

const res = await learner.goto(BASE + "/admin/courses");
if (res.status() !== 404) throw new Error(`learner got ${res.status()} on /admin/courses`);
step("learner cannot open the staff course page (404)");

console.log("CSP/page errors:", errors.length ? errors : "none");
await browser.close();
if (errors.length) process.exit(1);
