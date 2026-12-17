import type { Client } from "pg";

export type KnowledgeFixture = {
  source: string;
  document: string;
  approvedVersion: string;
  processedVersion: string;
  reviewedVersion: string;
};

/**
 * Seeds, as the database owner, one official source with:
 *  - an approved version containing "approved ospf passage"
 *  - a processed (unreviewed) version of a second document containing "draft secret passage"
 *  - a reviewed version of a third document, ready for approval
 */
export async function seedKnowledge(db: Client, submittedBy: string): Promise<KnowledgeFixture> {
  const one = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows[0].id as string;
  const source = await one(
    `insert into knowledge.sources (name, publisher, risk_tier, licence_type, licence_url, allowed_uses)
     values ('RFC Editor', 'IETF', 'official', 'open_other', 'https://trustee.ietf.org/license-info', array['orion_answers','learning_content'])
     returning id`,
  );
  const doc = async (title: string) =>
    one(
      `insert into knowledge.documents (source_id, title, pathway, topic, level) values ($1, $2, 'network', 'routing', 'foundation') returning id`,
      [source, title],
    );
  const version = async (document: string, text: string, status: string) => {
    const id = await one(
      `insert into knowledge.document_versions (document_id, version_number, source_format, source_text, content_hash, submitted_by, status)
       values ($1, 1, 'markdown', $2, md5($2), $3, 'processed') returning id`,
      [document, text, submittedBy],
    );
    await db.query(
      `insert into knowledge.chunks (version_id, ordinal, heading_path, heading_text, content, word_count) values ($1, 0, array['Routing'], 'Routing', $2, 3)`,
      [id, text],
    );
    if (status !== "processed") {
      await db.query(
        `update knowledge.document_versions set status = $2::knowledge.version_status, reviewed_by = $3, reviewed_at = now() where id = $1`,
        [id, status, submittedBy],
      );
    }
    return id;
  };
  const document = await doc("OSPF basics");
  const approvedVersion = await version(document, "This is the approved ospf passage about areas.", "approved");
  const processedVersion = await version(await doc("Draft"), "This is the draft secret passage.", "processed");
  const reviewedVersion = await version(await doc("Ready"), "This is the reviewed passage awaiting approval.", "reviewed");
  return { source, document, approvedVersion, processedVersion, reviewedVersion };
}

export type CourseFixture = { course: string; lesson: string };

/** Seeds, as the database owner, a course whose one lesson uses `document`, with an approved two-question quiz. */
export async function seedCourse(db: Client, document: string, approver: string): Promise<CourseFixture> {
  const id = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows[0].id as string;
  const course = await id(
    `insert into learning.courses (slug, title, pathway, level) values ('probe-course', 'Probe course', 'network', 'foundation') returning id`,
  );
  const mod = await id(
    `insert into learning.course_modules (course_id, slug, title, position) values ($1, 'basics', 'Basics', 1) returning id`,
    [course],
  );
  const lesson = await id(
    `insert into learning.lessons (module_id, slug, title, position, document_id) values ($1, 'ospf', 'OSPF', 1, $2) returning id`,
    [mod, document],
  );
  for (const [i, key] of ["q1", "q2"].entries()) {
    await db.query(
      `insert into learning.quiz_questions (lesson_id, key, position, prompt, choices, correct_index, explanation)
       values ($1, $2, $3, 'Which protocol is a link-state protocol?', '["RIP","OSPF"]', 1, 'OSPF floods link-state adverts.')`,
      [lesson, key, i + 1],
    );
  }
  await db.query(`insert into learning.quiz_approvals (lesson_id, approved_by) values ($1, $2)`, [lesson, approver]);
  return { course, lesson };
}
