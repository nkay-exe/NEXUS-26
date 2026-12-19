import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Page } from "@/components/page";
import { requirePermission } from "@/modules/identity";
import { getVersion, LICENCE_LABELS } from "@/modules/knowledge";
import { StatusBadge } from "../../status-badge";
import { ApproveForm, ReviewForm } from "./decision-forms";

export const metadata: Metadata = { title: "Knowledge version" };

const RULE_LABELS: Record<string, string> = {
  single_human: "one human reviewer (official or open source)",
  "own:second_person": "a second person (own content)",
  "own:cooling_off_reread": "a re-read at least 48 hours after review (own content, one reviewer)",
  "own:sole_approver": "the only person who can approve (own content, no second approver yet)",
};

const LEVEL_STYLE = { error: "text-danger", warning: "text-danger", info: "text-muted" } as const;

export default async function VersionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requirePermission("knowledge.read_all", `/admin/knowledge/versions/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const detail = await getVersion(id);
  if (!detail) notFound();
  const { version: v, document: d, source: s, chunks } = detail;

  return (
    <Page
      width="wide"
      title={`${d.title} · v${v.version_number}`}
      intro={<StatusBadge status={v.status} />}
    >
      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">Source</dt>
          <dd>
            {s.name} ({s.publisher}) · {LICENCE_LABELS[s.licence_type as keyof typeof LICENCE_LABELS] ?? s.licence_type}
            {s.licence_url ? (
              <> · <Link href={s.licence_url} className="link" target="_blank" rel="noreferrer">licence</Link></>
            ) : null}
            {s.usable ? "" : <span className="text-danger"> · not usable for search</span>}
          </dd>
          <dt className="text-muted">Classification</dt>
          <dd>{d.pathway} · {d.topic} · {d.level} · {s.risk_tier} source</dd>
          <dt className="text-muted">Content hash</dt>
          <dd className="font-mono text-xs break-all">{v.content_hash}</dd>
          {v.review_note ? (<><dt className="text-muted">Review notes</dt><dd className="whitespace-pre-wrap">{v.review_note}</dd></>) : null}
          {v.approval_rule ? (<><dt className="text-muted">Approved under</dt><dd>{RULE_LABELS[v.approval_rule] ?? v.approval_rule}</dd></>) : null}
          {v.retired_reason ? (<><dt className="text-muted">Retired because</dt><dd>{v.retired_reason.replace("_", " ")}</dd></>) : null}
          {detail.previous_approved ? (<><dt className="text-muted">Currently approved</dt><dd>
            <Link href={`/admin/knowledge/versions/${detail.previous_approved.id}`} className="link">
              v{detail.previous_approved.version_number}</Link> (retired automatically when this one is approved)</dd></>) : null}
        </dl>
        {access.can("knowledge.submit") && (v.status === "approved" || v.status === "retired") ? (
          <Link href={`/admin/knowledge/upload?from=${v.id}`} className="text-sm link">
            Upload a new version
          </Link>
        ) : null}
      </Card>

      <Card>
        <h2 className="font-semibold">Automatic checks</h2>
        {v.checks.length === 0 ? (
          <p className="text-sm text-muted">No problems found. Still read the chunks below.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {v.checks.map((c, i) => (
              <li key={i} className={LEVEL_STYLE[c.level]}>
                <span className="font-medium uppercase">{c.level}</span> {c.message}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {v.status === "processed" && access.can("knowledge.review") ? (
        <Card>
          <h2 className="font-semibold">Review</h2>
          <ReviewForm versionId={v.id} />
        </Card>
      ) : null}
      {v.status === "reviewed" && access.can("knowledge.approve") ? (
        <Card>
          <h2 className="font-semibold">Approve</h2>
          <ApproveForm versionId={v.id} rule={detail.approval_rule_if_approved_now} />
        </Card>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{chunks.length} chunk(s)</h2>
        {chunks.map((c) => (
          <article key={c.id} className="panel p-4">
            <header className="mb-2 flex flex-wrap justify-between gap-2 text-xs text-muted">
              <span>{c.heading_path.join(" › ")}</span>
              <span>
                #{c.ordinal + 1} · {c.word_count} words{c.has_code ? " · code" : ""}{c.has_table ? " · table" : ""}
              </span>
            </header>
            <pre className="overflow-x-auto font-mono text-sm whitespace-pre-wrap">{c.content}</pre>
          </article>
        ))}
      </section>
    </Page>
  );
}
