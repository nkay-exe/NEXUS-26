import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/page";
import { requirePermission } from "@/modules/identity";
import { getLabSummary } from "@/modules/netsim/data";
import { LABS } from "@/modules/netsim/labs";

export const metadata: Metadata = { title: "Labs" };

export default async function LabsPage() {
  await requirePermission("courses.learn", "/labs");
  const summary = new Map((await getLabSummary()).map((s) => [s.lab, s]));

  return (
    <Page
      width="wide"
      title="Labs"
      intro="Build networks, send real traffic through them, and watch every frame. Each lab checks your work and saves your progress."
    >
      <ol className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {LABS.map((lab, i) => {
          const s = summary.get(lab.slug);
          const total = lab.tasks.length + lab.questions.length;
          const status = s?.completed_at
            ? "Complete"
            : s
              ? `${s.passed} of ${total} done`
              : "Not started";
          return (
            <li
              key={lab.slug}
              className="panel lift relative flex flex-col gap-3 p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted">Lab {i + 1}</span>
                <span
                  className={`chip ${s?.completed_at ? "text-ok" : s ? "text-signal" : ""}`}
                >
                  {s ? <span className="led" aria-hidden="true" /> : null}
                  {status}
                </span>
              </div>
              <h2 className="text-xl font-semibold">
                <Link
                  href={`/labs/${lab.slug}`}
                  className="after:absolute after:inset-0 focus-visible:outline-none"
                >
                  {lab.title}
                </Link>
              </h2>
              <p className="text-muted">{lab.summary}</p>
              <p className="mt-auto text-sm text-muted">
                About {lab.minutes} minutes
              </p>
            </li>
          );
        })}
        <li className="panel lift relative flex flex-col gap-3 p-5 sm:p-6">
          <span className="text-sm text-muted">Practice</span>
          <h2 className="text-xl font-semibold">
            <Link
              href="/labs/subnetting"
              className="after:absolute after:inset-0 focus-visible:outline-none"
            >
              Subnetting practice
            </Link>
          </h2>
          <p className="text-muted">
            Endless subnetting questions with worked answers, and a calculator.
          </p>
        </li>
      </ol>
    </Page>
  );
}
