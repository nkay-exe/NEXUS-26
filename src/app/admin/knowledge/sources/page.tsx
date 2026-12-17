import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page } from "@/components/page";
import { requirePermission } from "@/modules/identity";
import { LICENCE_LABELS, listSources, USE_LABELS } from "@/modules/knowledge";
import { withdrawSource } from "@/modules/knowledge/actions";
import { SourceForm } from "./source-form";

export const metadata: Metadata = { title: "Sources and licences" };

export default async function SourcesPage() {
  const access = await requirePermission("knowledge.read_all", "/admin/knowledge/sources");
  const sources = await listSources();
  const canManage = access.can("knowledge.manage_sources");
  return (
    <Page
      title="Sources and licences"
      intro="Every document must come from a registered source with its licence recorded. Withdrawing a source removes its content from search immediately."
    >
      {sources.length === 0 ? <p className="text-muted">No sources yet.</p> : null}
      <ul className="flex flex-col gap-3">
        {sources.map((s) => (
          <li key={s.id} className="rounded-lg border border-line bg-surface p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium">
                {s.name} <span className="text-muted">· {s.publisher}</span>
              </span>
              <span className={s.usable ? "text-ok" : "text-danger"}>
                {s.withdrawn_at ? "Withdrawn" : s.usable ? "Usable for search" : "Not usable for search"}
              </span>
            </div>
            <p className="text-muted">
              {LICENCE_LABELS[s.licence_type as keyof typeof LICENCE_LABELS] ?? s.licence_type} · {s.risk_tier} ·{" "}
              {s.allowed_uses.map((u) => USE_LABELS[u as keyof typeof USE_LABELS] ?? u).join(", ")} · re-check by{" "}
              {s.recheck_on}
              {s.licence_expires_on ? ` · licence expires ${s.licence_expires_on}` : ""} · {s.documents} document(s)
            </p>
            <div className="mt-1 flex gap-4">
              {s.url ? <Link href={s.url} className="text-accent hover:underline" rel="noreferrer" target="_blank">Source</Link> : null}
              {s.licence_url ? <Link href={s.licence_url} className="text-accent hover:underline" rel="noreferrer" target="_blank">Licence</Link> : null}
              {canManage && !s.withdrawn_at ? (
                <form action={withdrawSource}>
                  <input type="hidden" name="sourceId" value={s.id} />
                  <button type="submit" className="text-danger hover:underline">Withdraw</button>
                </form>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {canManage ? (
        <Card>
          <h2 className="font-semibold">Register a source</h2>
          <SourceForm />
        </Card>
      ) : null}
    </Page>
  );
}
