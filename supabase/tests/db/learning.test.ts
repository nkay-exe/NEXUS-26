import type { Client } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { as, connect, createUser, resetDatabase, succeeds } from "./harness";
import { seedCourse, seedKnowledge, type CourseFixture, type KnowledgeFixture } from "./knowledge-fixture";

let db: Client;
let admin: string;
let learner: string;
let other: string;
let kn: KnowledgeFixture;
let course: CourseFixture;

const asLearner = <T>(fn: (c: Client) => Promise<T>, id = learner) => as(db, { kind: "user", id, aal: "aal1" }, fn);
const asAdmin = <T>(fn: (c: Client) => Promise<T>) => as(db, { kind: "user", id: admin, aal: "aal2" }, fn);

/** Runs as a user and commits, for steps whose effects later steps depend on. */
async function commitAs(user: string, aal: "aal1" | "aal2", fn: (c: Client) => Promise<void>) {
  await db.query("begin");
  await db.query("set local role authenticated");
  await db.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify({ sub: user, role: "authenticated", aal }),
  ]);
  try {
    await fn(db);
    await db.query("commit");
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}

const lesson = async (c: Client) =>
  (await c.query("select public.learning_get_lesson('probe-course', 'ospf') as l")).rows[0].l;

const manifest = (questions: object[], lessons: object[] | null = null) => ({
  slug: "probe-course",
  title: "Probe course",
  pathway: "network",
  level: "foundation",
  modules: [
    {
      slug: "basics",
      title: "Basics",
      lessons: lessons ?? [{ slug: "ospf", title: "OSPF", minutes: 12, document_id: kn.document, quiz: questions }],
    },
  ],
});

const adminLessons = async (c: Client) =>
  (await c.query("select public.learning_admin_course('probe-course') as c")).rows[0].c.lessons;

const question = (key: string, prompt = "Which protocol is a link-state protocol?") => ({
  key,
  prompt,
  choices: ["RIP", "OSPF"],
  correct_index: 1,
  explanation: "OSPF floods link-state adverts.",
});

beforeAll(async () => {
  await resetDatabase();
  db = await connect();
  admin = await createUser(db, "admin@example.test");
  learner = await createUser(db, "learner@example.test");
  other = await createUser(db, "other@example.test");
  await db.query("insert into identity.user_roles (user_id, role_key) values ($1, 'admin')", [admin]);
  kn = await seedKnowledge(db, admin);
  course = await seedCourse(db, kn.document, admin);
});

afterAll(async () => {
  await db?.end();
});

beforeEach(async () => {
  await db.query("update knowledge.sources set withdrawn_at = null, allowed_uses = array['orion_answers','learning_content']");
});

describe("lesson visibility", () => {
  it("shows an approved lesson with its text and quiz, without the answers", async () => {
    const l = await asLearner(lesson);
    expect(l.text).toContain("approved ospf passage");
    expect(l.quiz).toHaveLength(2);
    expect(JSON.stringify(l.quiz)).not.toContain("correct_index");
    expect(JSON.stringify(l.quiz)).not.toContain("explanation");
  });

  it("hides lessons whose document has no approved version", async () => {
    await db.query("insert into learning.lessons (module_id, slug, title, position, document_id) select module_id, 'draft', 'Draft', 2, d.id from learning.lessons, knowledge.document_versions v join knowledge.documents d on d.id = v.document_id where learning.lessons.id = $1 and v.id = $2", [course.lesson, kn.processedVersion]);
    try {
      const c = await asLearner((c) => c.query("select public.learning_get_course('probe-course') as c"));
      const slugs = c.rows[0].c.modules[0].lessons.map((l: { slug: string }) => l.slug);
      expect(slugs).toEqual(["ospf"]);
      expect(await asLearner((c) => c.query("select public.learning_get_lesson('probe-course', 'draft') as l")).then((r) => r.rows[0].l)).toBeNull();
    } finally {
      await db.query("delete from learning.lessons where slug = 'draft'");
    }
  });

  it("hides lessons when the source is withdrawn or does not allow learning use", async () => {
    await db.query("update knowledge.sources set withdrawn_at = now()");
    expect(await asLearner(lesson)).toBeNull();
    await db.query("update knowledge.sources set withdrawn_at = null, allowed_uses = array['orion_answers']");
    expect(await asLearner(lesson)).toBeNull();
    const list = await asLearner((c) => c.query("select public.learning_list_courses() as l"));
    expect(list.rows[0].l[0].lessons).toBe(0);
  });

  it("refuses anonymous visitors", async () => {
    expect(await succeeds(() => as(db, { kind: "anon" }, lesson))).toBe(false);
  });
});

describe("quizzes", () => {
  it("scores answers, returns explanations and completes the lesson on a pass", async () => {
    await asLearner(async (c) => {
      const fail = (await c.query("select public.learning_submit_quiz($1, '{\"q1\":1,\"q2\":0}') as r", [course.lesson])).rows[0].r;
      expect([fail.score, fail.total, fail.passed]).toEqual([1, 2, false]);
      expect(fail.results[1]).toMatchObject({ key: "q2", given: 0, correct: false, correct_index: 1 });
      expect((await lesson(c)).completed).toBe(false);

      const pass = (await c.query("select public.learning_submit_quiz($1, '{\"q1\":1,\"q2\":1}') as r", [course.lesson])).rows[0].r;
      expect(pass.passed).toBe(true);
      const l = await lesson(c);
      expect(l.completed).toBe(true);
      expect(l.best_score).toEqual({ score: 2, total: 2 });
    });
  });

  it("does not let a learner skip the quiz by completing the lesson by hand", async () => {
    expect(await succeeds(() => asLearner((c) => c.query("select public.learning_complete_lesson($1)", [course.lesson])))).toBe(false);
  });

  it("keeps attempts private", async () => {
    await commitAs(other, "aal1", async (c) => {
      await c.query("select public.learning_submit_quiz($1, '{\"q1\":0}')", [course.lesson]);
    });
    const seen = await asLearner((c) => c.query("select * from learning.quiz_attempts"));
    expect(seen.rowCount).toBe(0);
  });

  it("limits rapid attempts", async () => {
    await asLearner(async (c) => {
      for (let i = 0; i < 10; i++) await c.query("select public.learning_submit_quiz($1, '{}')", [course.lesson]);
      await expect(c.query("select public.learning_submit_quiz($1, '{}')", [course.lesson])).rejects.toThrow(/too many attempts/);
    });
  });
});

describe("course import", () => {
  it("keeps the quiz approval when nothing changed, and clears it when a question changes", async () => {
    await asAdmin(async (c) => {
      await c.query("select public.learning_upsert_course($1)", [manifest([question("q1"), question("q2")])]);
      expect((await adminLessons(c))[0].quiz_approved).toBe(true);
      await c.query("select public.learning_upsert_course($1)", [manifest([question("q1"), question("q2", "Which one is link-state, really?")])]);
      expect((await adminLessons(c))[0].quiz_approved).toBe(false);
      expect((await lesson(c)).quiz).toBeNull();
      await c.query("select public.learning_approve_quiz($1)", [course.lesson]);
      expect((await lesson(c)).quiz).toHaveLength(2);
    });
  });

  it("deactivates removed questions and deletes removed lessons", async () => {
    await asAdmin(async (c) => {
      await c.query("select public.learning_upsert_course($1)", [manifest([question("q1")])]);
      expect((await adminLessons(c))[0].questions).toBe(1);
      await c.query("select public.learning_upsert_course($1)", [manifest([], [])]);
      expect(await adminLessons(c)).toEqual([]);
    });
  });

  it("records course imports and quiz approvals in the audit log", async () => {
    await asAdmin(async (c) => {
      await c.query("select public.learning_upsert_course($1)", [manifest([question("q1"), question("q3")])]);
      await c.query("select public.learning_approve_quiz($1)", [course.lesson]);
      const actions = (await c.query("select action from public.admin_list_audit_events() where action like 'course.%' or action like 'quiz.%'")).rows.map((r) => r.action);
      expect(actions).toEqual(expect.arrayContaining(["course.upserted", "quiz.approved"]));
    });
  });

  it("refuses imports from learners and from admins without MFA", async () => {
    const run = (c: Client) => c.query("select public.learning_upsert_course($1)", [manifest([])]);
    expect(await succeeds(() => asLearner(run))).toBe(false);
    expect(await succeeds(() => as(db, { kind: "user", id: admin, aal: "aal1" }, run))).toBe(false);
  });
});

describe("labs", () => {
  it("records results and reports only the learner's own stats", async () => {
    await commitAs(learner, "aal1", async (c) => {
      await c.query("select public.learning_record_lab('subnetting', 'network', 1, true)");
      await c.query("select public.learning_record_lab('subnetting', 'network', 2, false)");
    });
    const mine = await asLearner((c) => c.query("select public.learning_lab_stats('subnetting') as s"));
    expect(mine.rows[0].s).toEqual([{ kind: "network", attempts: 2, correct: 1 }]);
    const theirs = await asLearner((c) => c.query("select public.learning_lab_stats('subnetting') as s"), other);
    expect(theirs.rows[0].s).toEqual([]);
  });

  it("rejects unknown labs", async () => {
    expect(await succeeds(() => asLearner((c) => c.query("select public.learning_record_lab('hacking', 'x', 1, true)")))).toBe(false);
  });
});

describe("network labs", () => {
  const save = (c: Client, tasks: string[], lab = "first-network") =>
    c.query("select public.learning_save_sim_lab($1, $2, $3, $4, 5) as r", [lab, { topology: {}, history: [] }, tasks, []]);
  const get = (c: Client) => c.query("select public.learning_get_sim_lab('first-network') as p").then((r) => r.rows[0].p);

  it("saves work, keeps the first completion, and shows it only to its owner", async () => {
    await commitAs(learner, "aal1", async (c) => {
      await save(c, ["cable"]);
    });
    let mine = await asLearner(get);
    expect(mine.tasks_passed).toEqual(["cable"]);
    expect(mine.completed_at).toBeNull();
    await db.query("update learning.sim_lab_progress set updated_at = now() - interval '1 minute'");
    await commitAs(learner, "aal1", async (c) => {
      await save(c, ["a", "b", "c", "d", "e"]);
    });
    mine = await asLearner(get);
    expect(mine.completed_at).not.toBeNull();
    await db.query("update learning.sim_lab_progress set updated_at = now() - interval '1 minute'");
    await commitAs(learner, "aal1", async (c) => {
      await save(c, ["a"]);
    });
    expect((await asLearner(get)).completed_at).not.toBeNull();
    expect(await asLearner(get, other)).toBeNull();
    const summary = await asLearner((c) => c.query("select public.learning_sim_lab_summary() as s").then((r) => r.rows[0].s));
    expect(summary).toEqual([expect.objectContaining({ lab: "first-network", passed: 1, total: 5 })]);
  });

  it("rejects unknown labs, rapid saves and anonymous callers", async () => {
    expect(await succeeds(() => asLearner((c) => save(c, [], "hacking")))).toBe(false);
    await db.query("update learning.sim_lab_progress set updated_at = now()");
    expect(await succeeds(() => asLearner((c) => save(c, [])))).toBe(false);
    expect(await succeeds(() => as(db, { kind: "anon" }, (c) => save(c, [])))).toBe(false);
  });

  it("lets lessons point at the new labs", async () => {
    const def = (await db.query("select pg_get_constraintdef(oid) as d from pg_constraint where conname = 'lessons_lab_check'")).rows[0].d;
    for (const lab of ["subnetting", "first-network", "mac-learning", "default-gateway", "static-routes", "traceroute-loop", "dns-lookup"])
      expect(def).toContain(`'${lab}'`);
  });

  it("saves progress for the stage 2 labs", async () => {
    const progress = (await db.query("select pg_get_constraintdef(oid) as d from pg_constraint where conname = 'sim_lab_progress_lab_check'")).rows[0].d;
    for (const lab of ["static-routes", "traceroute-loop", "dns-lookup"]) expect(progress).toContain(`'${lab}'`);
    expect(progress).not.toContain("'subnetting'");
  });
});

describe("activity", () => {
  const activity = (c: Client, days = 14) => c.query("select public.learning_my_activity($1) as a", [days]).then((r) => r.rows[0].a);
  const today = (a: { days: { day: string }[] }) => a.days[a.days.length - 1] as unknown as Record<string, number | string>;

  it("reports the learner's own lessons, quiz attempts and lab answers, and recent completions", async () => {
    // Earlier tests may have given the other learner activity, so check theirs does not change.
    const theirsBefore = await asLearner((c) => activity(c), other);
    await commitAs(learner, "aal1", async (c) => {
      await c.query("select public.learning_submit_quiz($1, '{\"q1\":1,\"q2\":1}')", [course.lesson]);
      await c.query("select public.learning_record_lab('subnetting', 'mask', 3, true)");
    });
    const mine = await asLearner((c) => activity(c));
    expect(mine.days).toHaveLength(14);
    expect(today(mine).lessons).toBeGreaterThanOrEqual(1);
    expect(today(mine).quizzes).toBeGreaterThanOrEqual(1);
    expect(today(mine).lab).toBeGreaterThanOrEqual(1);
    expect(mine.recent[0]).toMatchObject({ course: "probe-course", lesson: "ospf", title: "OSPF", module: "Basics" });

    const theirs = await asLearner((c) => activity(c), other);
    expect(theirs).toEqual(theirsBefore);
  });

  it("clamps the window and hides lessons that are no longer live", async () => {
    expect((await asLearner((c) => activity(c, 1))).days).toHaveLength(7);
    await db.query("update knowledge.sources set withdrawn_at = now()");
    expect((await asLearner((c) => activity(c))).recent).toEqual([]);
  });

  it("refuses anonymous visitors", async () => {
    expect(await succeeds(() => as(db, { kind: "anon" }, (c) => activity(c)))).toBe(false);
  });
});
