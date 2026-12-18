import type { Metadata } from "next";
import { Page } from "@/components/page";
import { requirePermission } from "@/modules/identity";
import { getLabStats } from "@/modules/learning";
import { Calculator } from "./calculator";
import { Practice } from "./practice";

export const metadata: Metadata = { title: "Subnetting lab" };

const LABELS: Record<string, string> = {
  network: "Network address",
  broadcast: "Broadcast address",
  usable_hosts: "Usable hosts",
  mask: "Prefix to mask",
  prefix_for_hosts: "Sizing for hosts",
  same_subnet: "Same subnet?",
};

export default async function SubnettingLabPage() {
  await requirePermission("courses.learn", "/labs/subnetting");
  const stats = await getLabStats("subnetting");
  return (
    <Page
      width="wide"
      title="Subnetting lab"
      intro="Practise until it is automatic. Every question comes with a worked explanation."
    >
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Practice />
          <RecordPanel stats={stats} />
        </div>
        <Calculator />
      </div>
    </Page>
  );
}

function RecordPanel({
  stats,
}: {
  stats: Awaited<ReturnType<typeof getLabStats>>;
}) {
  return (
    <section className="panel flex flex-col gap-3 p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Your record</h2>
      {stats.length === 0 ? (
        <p className="text-muted">No answers yet.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="border-b border-line py-1.5 text-left">
                Question type
              </th>
              <th className="border-b border-line py-1.5 text-right">
                Correct
              </th>
              <th className="border-b border-line py-1.5 text-right">
                Accuracy
              </th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.kind}>
                <td className="border-b border-line py-1.5">
                  {LABELS[s.kind] ?? s.kind}
                </td>
                <td className="border-b border-line py-1.5 text-right">
                  {s.correct} of {s.attempts}
                </td>
                <td className="border-b border-line py-1.5 text-right font-mono">
                  {Math.round((s.correct / s.attempts) * 100)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
