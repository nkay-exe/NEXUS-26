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
    name: new RegExp(`^(PC|Server|Switch|Router) ${name}\\b`),
  });
const tab = (name) => page.getByRole("tab", { name: new RegExp(name) });
async function setAddress(name, label, value) {
  await page.getByRole("radio", { name: "Select and move" }).click();
  await device(name).click();
  const field = page.getByLabel(label, { exact: true });
  await field.fill(value);
  await field.press("Enter");
}
async function pingAndWait(from, to, command = "ping") {
  await page
    .getByLabel("Command")
    .selectOption(command === "ping" ? "Ping" : "Traceroute");
  await page.getByLabel("from", { exact: true }).selectOption({ label: from });
  await page.getByLabel("to", { exact: true }).fill(to);
  await page
    .getByRole("button", {
      name: command === "ping" ? "Send ping" : "Run traceroute",
    })
    .click();
}
async function addRoute(router, network, nextHop) {
  await page.getByRole("radio", { name: "Select and move" }).click();
  await device(router).click();
  await page.getByLabel("Destination network").fill(network);
  await page.getByLabel("Next hop").fill(nextHop);
  await page.getByRole("button", { name: "Add route" }).click();
  await page.getByRole("cell", { name: network, exact: true }).waitFor();
}
const finished = () =>
  page
    .locator('[role="status"]')
    .filter({ hasText: /worked|No reply|unreachable|TTL|Reached|Traceroute|look up/ })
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
await pingAndWait("PC1", "192.168.1.20");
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
await pingAndWait("PC1", "10.0.0.12");
await page.getByRole("button", { name: "Skip to end" }).click();
await finished();
await pingAndWait("PC3", "10.0.0.11");
await page.getByRole("button", { name: "Skip to end" }).click();
await page.getByRole("radio", { name: "Select and move" }).click();
await device("SW1").click();
await page.screenshot({ path: `${shots}/n06-mac-learning-table.png` });
await pingAndWait("PC4", "10.0.0.12");
await page.getByRole("button", { name: "Skip to end" }).click();
await finished();
await tab("Tasks").click();
await page.getByText("Tasks 3/3").waitFor();
step("mac-learning: switch learned every PC");

// Lab 3: default gateway.
await page.goto(BASE + "/labs/default-gateway");
await pingAndWait("PC1", "192.168.2.20");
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
await pingAndWait("PC1", "192.168.2.20");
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

// Lab 4: static routes across three routers.
await page.goto(BASE + "/labs/static-routes");
await pingAndWait("PC1", "10.3.0.10");
await page.getByRole("button", { name: "Skip to end" }).click();
await page.getByText(/unreachable|no route/).first().waitFor();
await addRoute("R1", "10.3.0.0/24", "10.0.12.2");
await addRoute("R2", "10.3.0.0/24", "10.0.23.2");
// A route whose next hop isn't on a connected network is flagged, then removed.
await addRoute("R2", "10.9.0.0/24", "10.0.99.1");
await page.getByText("Not used: no connected network").waitFor();
await page.screenshot({ path: `${shots}/n12-routing-table.png` });
await page
  .getByRole("button", { name: "Remove route to 10.9.0.0/24" })
  .click();
await page.getByLabel("Destination network").fill("10.1.0.5/24");
await page.getByLabel("Next hop").fill("10.0.12.1");
await page.getByRole("button", { name: "Add route" }).click();
await page.getByText("Did you mean 10.1.0.0/24?").waitFor();
await page.getByLabel("Destination network").fill("10.1.0.0/24");
await page.getByRole("button", { name: "Add route" }).click();
await page.getByRole("cell", { name: "10.1.0.0/24", exact: true }).waitFor();
await addRoute("R3", "10.1.0.0/24", "10.0.23.1");
await pingAndWait("PC1", "10.3.0.10");
await page.getByRole("button", { name: "Skip to end" }).click();
await page
  .getByText("Reply from 10.3.0.10. The ping worked.")
  .first()
  .waitFor();
await page.screenshot({ path: `${shots}/n13-static-routes-works.png` });
await tab("Tasks").click();
await page.getByText("Tasks 4/4").waitFor();
await answer(
  "R2 never talks to PC1 directly. Why does it still need a route to 10.1.0.0/24?",
  "PC2's reply to PC1 passes through R2 on its way back",
);
await answer(
  "PC1 sends the echo request with TTL 64. What is the TTL when it reaches PC2?",
  "61",
);
await answer(
  "A router has a default route (0.0.0.0/0) and a route to 10.3.0.0/24. Which does it use for a packet to 10.3.0.10?",
  "The 10.3.0.0/24 route, because the longest matching prefix wins",
);
await page.getByRole("button", { name: "Check answers and save" }).click();
await page.getByText("Lab complete. Your work is saved.").waitFor();
step("static-routes: routes added, bad input explained, ping crosses 3 routers");

// Lab 5: routing loop.
await page.goto(BASE + "/labs/traceroute-loop");
await pingAndWait("PC1", "10.3.0.10", "traceroute");
await page.getByRole("button", { name: "Skip to end" }).click();
await page.getByText(/routing loop/).first().waitFor();
await page.getByRole("region", { name: "Traceroute result" }).waitFor();
await page.screenshot({ path: `${shots}/n14-traceroute-loop.png` });
await page.getByRole("radio", { name: "Select and move" }).click();
await device("R2").click();
await page
  .getByRole("button", { name: "Remove route to 10.3.0.0/24" })
  .click();
await addRoute("R2", "10.3.0.0/24", "10.0.23.2");
await pingAndWait("PC1", "10.3.0.10", "traceroute");
await page.getByRole("button", { name: "Skip to end" }).click();
await page.getByText("Reached 10.3.0.10 in 4 hops.").first().waitFor();
await page.screenshot({ path: `${shots}/n15-traceroute-fixed.png` });
await tab("Tasks").click();
await page.getByText("Tasks 3/3").waitFor();
await answer(
  "The broken traceroute listed R1, R2, R1, R2 and so on. What does that pattern mean?",
  "R1 and R2 keep passing the packet to each other: a routing loop",
);
await answer(
  "How does traceroute find out each router's address?",
  /It sends probes with TTL 1, 2, 3/,
);
await answer(
  "Why didn't the looping ping circle between R1 and R2 forever?",
  "Each router lowers the TTL by one, and the packet is dropped when it reaches 0",
);
await page.getByRole("button", { name: "Check answers and save" }).click();
await page.getByText("Lab complete. Your work is saved.").waitFor();
step("traceroute-loop: loop seen, R2 fixed, trace reaches PC2");

// Lab 6: DNS.
await page.goto(BASE + "/labs/dns-lookup");
await pingAndWait("PC1", "web.lab");
await page.getByText(/no DNS server/i).first().waitFor();
await setAddress("PC1", "DNS server", "10.0.0.53");
await pingAndWait("PC1", "web.lab");
await page.waitForTimeout(1600);
await page.screenshot({ path: `${shots}/n16-dns-query.png` });
await page.getByRole("button", { name: "Skip to end" }).click();
await page
  .getByText("Reply from 10.0.0.80. The ping worked.")
  .first()
  .waitFor();
await pingAndWait("PC1", "files.lab");
await page.getByRole("button", { name: "Skip to end" }).click();
await page.getByText(/NXDOMAIN/).first().waitFor();
await device("NS1").click();
await page.getByLabel("Name", { exact: true }).fill("files.lab");
await page.getByLabel("Address", { exact: true }).fill("10.0.0.81");
await page.getByRole("button", { name: "Add record" }).click();
await page.getByRole("cell", { name: "files.lab", exact: true }).waitFor();
await page.screenshot({ path: `${shots}/n17-dns-records.png` });
await pingAndWait("PC1", "files.lab");
await page.getByRole("button", { name: "Skip to end" }).click();
await page
  .getByText("Reply from 10.0.0.81. The ping worked.")
  .first()
  .waitFor();
await tab("Tasks").click();
await page.getByText("Tasks 4/4").waitFor();
await answer("How did PC1's DNS query travel to NS1?", "UDP port 53");
await answer(
  "Before files.lab had a record, what did NS1 answer?",
  /No such name/,
);
await answer(
  "Before its first DNS query, PC1 sent an ARP request. Why?",
  /To find NS1's MAC address/,
);
await page.getByRole("button", { name: "Check answers and save" }).click();
await page.getByText("Lab complete. Your work is saved.").waitFor();
await page.reload();
await page.getByText("Tasks 4/4").waitFor();
step("dns-lookup: name lookup, NXDOMAIN, new record, restored after reload");

await page.goto(BASE + "/labs");
await page.getByText("Complete").first().waitFor();
await page.getByText(/of \d+ done/).first().waitFor();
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
