import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/page";
import { listAuditEvents } from "@/modules/audit";
import { requirePermission } from "@/modules/identity";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  await requirePermission("audit.read", "/admin/audit");
  const before = Number((await searchParams).before);
  const events = await listAuditEvents({ limit: 50, beforeId: Number.isSafeInteger(before) && before > 0 ? before : undefined });
  const last = events.at(-1);

  return (
    <Page title="Audit log" intro="Append-only: no one, including administrators, can edit or delete entries.">
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              <th scope="col" className="p-3">When (UTC)</th>
              <th scope="col" className="p-3">Action</th>
              <th scope="col" className="p-3">Actor</th>
              <th scope="col" className="p-3">Target</th>
              <th scope="col" className="p-3">Details</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-b border-line last:border-0 align-top">
                <td className="p-3 whitespace-nowrap">{e.occurred_at.replace("T", " ").slice(0, 19)}</td>
                <td className="p-3 font-mono">{e.action}</td>
                <td className="p-3 font-mono text-xs">{e.actor_id ?? "system"}</td>
                <td className="p-3 font-mono text-xs">{e.target_id ?? ""}</td>
                <td className="p-3 font-mono text-xs">{JSON.stringify(e.details)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {last && events.length === 50 ? (
        <Link href={`/admin/audit?before=${last.id}`} className="text-accent hover:underline">
          Older entries
        </Link>
      ) : null}
    </Page>
  );
}
