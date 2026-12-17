import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/page";
import { listVersions, STATUSES, STATUS_LABELS } from "@/modules/knowledge";
import { StatusBadge } from "./status-badge";

export const metadata: Metadata = { title: "Knowledge review queue" };

export default async function QueuePage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const requested = (await searchParams).status;
  const status = STATUSES.find((s) => s === requested);
  const filter = requested === "all" ? undefined : (status ?? "processed");
  const versions = await listVersions(filter);

  return (
    <Page
      title="Knowledge review queue"
      intro="Nothing is searchable until a person has reviewed and approved it. Automatic checks only advise."
    >
      <div className="flex flex-wrap gap-2 text-sm">
        {[...STATUSES.filter((s) => s !== "submitted"), "all" as const].map((s) => (
          <Link
            key={s}
            href={`/admin/knowledge?status=${s}`}
            aria-current={(filter ?? "all") === s ? "page" : undefined}
            className="rounded-md border border-line px-2 py-1 aria-[current=page]:border-accent aria-[current=page]:text-accent"
          >
            {s === "all" ? "All" : STATUS_LABELS[s]}
          </Link>
        ))}
      </div>
      {versions.length === 0 ? (
        <p className="text-muted">Nothing here.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th scope="col" className="p-3">Document</th>
                <th scope="col" className="p-3">Source</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3">Chunks</th>
                <th scope="col" className="p-3">Check warnings</th>
              </tr>
            </thead>
            <tbody>
              {versions.map((v) => (
                <tr key={v.id} className="border-b border-line last:border-0 align-top">
                  <td className="p-3">
                    <Link href={`/admin/knowledge/versions/${v.id}`} className="text-accent hover:underline">
                      {v.title}
                    </Link>{" "}
                    <span className="text-muted">v{v.version_number}</span>
                    <div className="text-xs text-muted">
                      {v.pathway} · {v.topic} · {v.level}
                    </div>
                  </td>
                  <td className="p-3">{v.source_name}</td>
                  <td className="p-3">
                    <StatusBadge status={v.status} />
                  </td>
                  <td className="p-3">{v.chunk_count}</td>
                  <td className="p-3">{v.warnings > 0 ? <span className="text-danger">{v.warnings}</span> : "0"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
