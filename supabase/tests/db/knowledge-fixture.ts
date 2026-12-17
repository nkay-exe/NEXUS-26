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
