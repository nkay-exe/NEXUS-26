import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, connect, createUser, resetDatabase, succeeds } from "./harness";

let db: Client;
let admin: string;
let reviewer: string;
let learner: string;

const asAdmin = <T>(fn: (c: Client) => Promise<T>) => as(db, { kind: "user", id: admin, aal: "aal2" }, fn);
const asReviewer = <T>(fn: (c: Client) => Promise<T>) => as(db, { kind: "user", id: reviewer, aal: "aal2" }, fn);
const asLearner = <T>(fn: (c: Client) => Promise<T>) => as(db, { kind: "user", id: learner, aal: "aal1" }, fn);

/** Runs a whole sequence as one user and commits (as() rolls back, so use a raw transaction). */
async function commitAs(user: string, fn: (c: Client) => Promise<void>) {
  await db.query("begin");
  await db.query("set local role authenticated");
  await db.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify({ sub: user, role: "authenticated", aal: "aal2" }),
  ]);
  try {
    await fn(db);
    await db.query("commit");
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}

const chunk = (ordinal: number, content: string, headingPath = ["OSPF"]) => ({
  ordinal,
  headingPath,
  content,
  wordCount: content.split(/\s+/).length,
  hasCode: false,
  hasTable: false,
});

async function registerSource(tier: "official" | "own", extra: { expires?: string } = {}): Promise<string> {
  let id = "";
  await commitAs(admin, async (c) => {
    const r = await c.query(
      `select public.knowledge_register_source($1, 'Publisher', null, $2, $3, $4, '', array['orion_answers'], $5) as id`,
      [
        `${tier} source ${Math.random()}`,
        tier,
        tier === "own" ? "own_content" : "cc_by",
        tier === "own" ? null : "https://creativecommons.org/licenses/by/4.0/",
        extra.expires ?? null,
      ],
    );
    id = r.rows[0].id;
  });
  return id;
}

async function submitAndProcess(source: string, text: string, document: string | null = null) {
  let version = "";
  await commitAs(admin, async (c) => {
    const r = await c.query(
      `select public.knowledge_submit($1, $2, 'OSPF areas', 'network', 'routing', 'foundation', 'markdown', $3) as id`,
      [document, source, text],
    );
    version = r.rows[0].id;
    await c.query("select public.knowledge_store_processing($1, $2, '[]'::jsonb)", [
      version,
      JSON.stringify([chunk(0, text)]),
    ]);
  });
  const doc = (await db.query("select document_id from knowledge.document_versions where id = $1", [version]))
    .rows[0].document_id as string;
  return { version, document: doc };
}

const status = async (version: string) =>
  (await db.query("select status, retired_reason, approval_rule from knowledge.document_versions where id = $1", [version]))
    .rows[0];

const searchAsLearner = (q: string) =>
  asLearner(async (c) => (await c.query("select * from public.knowledge_search($1)", [q])).rows);

beforeAll(async () => {
  await resetDatabase();
  db = await connect();
  admin = await createUser(db, "admin@example.test");
  reviewer = await createUser(db, "reviewer@example.test");
  learner = await createUser(db, "learner@example.test");
  await db.query("insert into identity.user_roles (user_id, role_key) values ($1, 'admin'), ($2, 'reviewer')", [
    admin,
    reviewer,
  ]);
});

afterAll(async () => {
  await db?.end();
});

describe("knowledge lifecycle", () => {
  it("moves an official document through all five states, auditing each step", async () => {
    const source = await registerSource("official");
    const v1 = await submitAndProcess(source, "Every OSPF area connects to the backbone area zero.");
    expect((await status(v1.version)).status).toBe("processed");
    expect(await searchAsLearner("backbone area zero")).toHaveLength(0);

    await commitAs(reviewer, (c) => c.query("select public.knowledge_review($1, 'pass', 'Matches RFC 2328 section 3')", [v1.version]).then(() => {}));
    expect((await status(v1.version)).status).toBe("reviewed");
    expect(await searchAsLearner("backbone area zero")).toHaveLength(0);

    await commitAs(reviewer, (c) => c.query("select public.knowledge_approve($1, '')", [v1.version]).then(() => {}));
    expect(await status(v1.version)).toMatchObject({ status: "approved", approval_rule: "single_human" });
    const hits = await searchAsLearner("backbone area zero");
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ source_name: expect.stringContaining("official source"), version_number: 1 });

    // A new version supersedes the old one when approved.
    const v2 = await submitAndProcess(source, "Every OSPF area must connect to the backbone, area 0.0.0.0.", v1.document);
    await commitAs(reviewer, (c) => c.query("select public.knowledge_review($1, 'pass', 'Updated wording checked')", [v2.version]).then(() => {}));
    await commitAs(reviewer, (c) => c.query("select public.knowledge_approve($1, '')", [v2.version]).then(() => {}));
    expect(await status(v1.version)).toMatchObject({ status: "retired", retired_reason: "superseded" });
    const after = await searchAsLearner("backbone");
    expect(after.map((h) => h.version_number)).toEqual([2]);

    const events = (
      await db.query(
        "select action from audit.audit_events where target_id = $1 order by id",
        [v1.version],
      )
    ).rows.map((r) => r.action);
    expect(events).toEqual([
      "knowledge.submitted",
      "knowledge.processed",
      "knowledge.reviewed",
      "knowledge.approved",
      "knowledge.retired",
    ]);
  });

  it("rejection retires the version and keeps it out of search", async () => {
    const source = await registerSource("official");
    const v = await submitAndProcess(source, "Spanning tree elects a root bridge by lowest bridge ID.");
    await commitAs(reviewer, (c) => c.query("select public.knowledge_review($1, 'reject', 'Extraction broke the table')", [v.version]).then(() => {}));
    expect(await status(v.version)).toMatchObject({ status: "retired", retired_reason: "rejected" });
    expect(await searchAsLearner("root bridge")).toHaveLength(0);
  });

  it("refuses to skip states and requires a review note", async () => {
    const source = await registerSource("official");
    const v = await submitAndProcess(source, "VLAN trunks carry traffic for several VLANs.");
    expect(await asReviewer((c) => succeeds(() => c.query("select public.knowledge_approve($1, '')", [v.version])))).toBe(false);
    expect(await asReviewer((c) => succeeds(() => c.query("select public.knowledge_review($1, 'pass', '')", [v.version])))).toBe(false);
  });
});

describe("own content needs a second person or a 48-hour re-read", () => {
  it("blocks same-person approval until 48 hours after review, then records the rule", async () => {
    const source = await registerSource("own");
    const v = await submitAndProcess(source, "Our lesson: a /26 subnet has 64 addresses and 62 usable hosts.");
    await commitAs(admin, (c) => c.query("select public.knowledge_review($1, 'pass', 'Checked my own maths')", [v.version]).then(() => {}));
    expect(await asAdmin((c) => succeeds(() => c.query("select public.knowledge_approve($1, '')", [v.version])))).toBe(false);

    await db.query("update knowledge.document_versions set reviewed_at = now() - interval '49 hours' where id = $1", [v.version]);
    await commitAs(admin, (c) => c.query("select public.knowledge_approve($1, 'Re-read after 48h')", [v.version]).then(() => {}));
    expect(await status(v.version)).toMatchObject({ status: "approved", approval_rule: "own:cooling_off_reread" });
  });

  it("allows a different person to approve straight away", async () => {
    const source = await registerSource("own");
    const v = await submitAndProcess(source, "Our lesson: a /30 subnet has two usable hosts.");
    await commitAs(admin, (c) => c.query("select public.knowledge_review($1, 'pass', 'Checked')", [v.version]).then(() => {}));
    await commitAs(reviewer, (c) => c.query("select public.knowledge_approve($1, '')", [v.version]).then(() => {}));
    expect(await status(v.version)).toMatchObject({ status: "approved", approval_rule: "own:second_person" });
  });
});

describe("own content with a single approver", () => {
  it("lets the only person who can approve approve their own review straight away", async () => {
    const source = await registerSource("own");
    const v = await submitAndProcess(source, "Our lesson: a /29 subnet has six usable hosts.");
    await commitAs(admin, (c) => c.query("select public.knowledge_review($1, 'pass', 'Checked')", [v.version]).then(() => {}));

    // While the reviewer can also approve, the admin still needs a second person.
    expect(await asAdmin((c) => succeeds(() => c.query("select public.knowledge_approve($1, '')", [v.version])))).toBe(false);

    // Remove every other approver inside one transaction, approve as the admin, then roll everything back.
    await db.query("begin");
    try {
      await db.query(
        `delete from identity.user_roles where user_id <> $1 and role_key in
           (select role_key from identity.role_permissions where permission_key = 'knowledge.approve')`,
        [admin],
      );
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: admin, role: "authenticated", aal: "aal2" }),
      ]);
      await db.query("select public.knowledge_approve($1, 'Only approver')", [v.version]);
      await db.query("reset role");
      const { rows } = await db.query("select status, approval_rule from knowledge.document_versions where id = $1", [
        v.version,
      ]);
      expect(rows[0]).toMatchObject({ status: "approved", approval_rule: "own:sole_approver" });
    } finally {
      await db.query("rollback");
    }
  });
});

describe("licences and sources", () => {
  it("refuses uploads to unknown, withdrawn or expired sources", async () => {
    const expired = await registerSource("official", { expires: "2020-01-01" });
    const submit = (src: string) =>
      asAdmin((c) =>
        succeeds(() =>
          c.query("select public.knowledge_submit(null, $1, 'Doc', 'network', 'x', 'foundation', 'markdown', 'text')", [src]),
        ),
      );
    expect(await submit(expired)).toBe(false);
    expect(await submit("6f9619ff-8b86-4011-b42d-00c04fc964ff")).toBe(false);
  });

  it("requires a licence link for third-party sources", async () => {
    const ok = await asAdmin((c) =>
      succeeds(() =>
        c.query(
          "select public.knowledge_register_source('No licence', 'X', null, 'official', 'cc_by', null, '', array['orion_answers'], null)",
        ),
      ),
    );
    expect(ok).toBe(false);
  });

  it("withdrawing a source removes its content from search immediately", async () => {
    const source = await registerSource("official");
    const v = await submitAndProcess(source, "Link aggregation bundles physical ports into one logical link.");
    await commitAs(reviewer, (c) => c.query("select public.knowledge_review($1, 'pass', 'ok here')", [v.version]).then(() => {}));
    await commitAs(reviewer, (c) => c.query("select public.knowledge_approve($1, '')", [v.version]).then(() => {}));
    expect(await searchAsLearner("link aggregation")).toHaveLength(1);
    await commitAs(admin, (c) => c.query("select public.knowledge_withdraw_source($1)", [source]).then(() => {}));
    expect(await searchAsLearner("link aggregation")).toHaveLength(0);
    expect(await status(v.version)).toMatchObject({ status: "retired", retired_reason: "source_withdrawn" });
  });

  it("an expired licence hides content at query time and the retire job retires it", async () => {
    const source = await registerSource("official");
    const v = await submitAndProcess(source, "ARP maps IPv4 addresses to MAC addresses on a local network.");
    await commitAs(reviewer, (c) => c.query("select public.knowledge_review($1, 'pass', 'ok here')", [v.version]).then(() => {}));
    await commitAs(reviewer, (c) => c.query("select public.knowledge_approve($1, '')", [v.version]).then(() => {}));
    expect(await searchAsLearner("ARP MAC")).toHaveLength(1);
    await db.query("update knowledge.sources set licence_expires_on = current_date - 1 where id = $1", [source]);
    expect(await searchAsLearner("ARP MAC")).toHaveLength(0);
    const retired = (await db.query("select public.knowledge_retire_expired() as n")).rows[0].n;
    expect(retired).toBeGreaterThanOrEqual(1);
    expect(await status(v.version)).toMatchObject({ status: "retired", retired_reason: "licence_expired" });
  });

  it("content not licensed for ORION answers is never searchable", async () => {
    const source = await registerSource("official");
    await db.query("update knowledge.sources set allowed_uses = array['learning_content'] where id = $1", [source]);
    const v = await submitAndProcess(source, "DHCP leases addresses to hosts for a limited time.");
    await commitAs(reviewer, (c) => c.query("select public.knowledge_review($1, 'pass', 'ok here')", [v.version]).then(() => {}));
    await commitAs(reviewer, (c) => c.query("select public.knowledge_approve($1, '')", [v.version]).then(() => {}));
    expect(await searchAsLearner("DHCP leases")).toHaveLength(0);
  });
});

describe("approved content is immutable", () => {
  it("blocks changes to chunks of reviewed or approved versions, even for the owner", async () => {
    const source = await registerSource("official");
    const v = await submitAndProcess(source, "TCP uses a three-way handshake.");
    await commitAs(reviewer, (c) => c.query("select public.knowledge_review($1, 'pass', 'ok here')", [v.version]).then(() => {}));
    await expect(db.query("update knowledge.chunks set content = 'x' where version_id = $1", [v.version])).rejects.toThrow(
      /cannot be changed/,
    );
  });
});

describe("evaluation", () => {
  it("scores hits at k and records the run", async () => {
    const source = await registerSource("official");
    const v = await submitAndProcess(source, "ICMP echo request and echo reply messages are used by ping.");
    await commitAs(reviewer, (c) => c.query("select public.knowledge_review($1, 'pass', 'ok here')", [v.version]).then(() => {}));
    await commitAs(reviewer, (c) => c.query("select public.knowledge_approve($1, '')", [v.version]).then(() => {}));
    await commitAs(reviewer, async (c) => {
      await c.query("select public.knowledge_add_eval_question('Which messages does ping use?', $1, 'echo request')", [v.document]);
      await c.query("select public.knowledge_add_eval_question('What does BGP stand for?', $1, 'border gateway')", [v.document]);
    });
    let result: { questions: number; hits: number } = { questions: 0, hits: 0 };
    await commitAs(reviewer, async (c) => {
      result = (await c.query("select public.knowledge_run_eval(8) as r")).rows[0].r;
    });
    expect(result).toMatchObject({ questions: 2, hits: 1 });
    expect((await db.query("select count(*)::int as n from knowledge.eval_runs")).rows[0].n).toBe(1);
  });
});
