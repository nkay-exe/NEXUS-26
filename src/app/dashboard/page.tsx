import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page } from "@/components/page";
import { ProgressBar } from "@/components/progress";
import { requireUser } from "@/modules/identity";
import { listCourses } from "@/modules/learning";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const access = await requireUser("/dashboard");
  const courses = access.can("courses.learn") ? (await listCourses()).filter((c) => c.lessons > 0) : [];
  return (
    <Page width="wide" title={`Welcome, ${access.display_name ?? "learner"}`} intro="Pick up where you left off.">
      {access.needsMfa ? (
        <p role="status" className="flex items-start gap-3 rounded-lg border border-signal/40 bg-signal/10 px-4 py-3 text-sm">
          <span className="led mt-1.5 text-signal" aria-hidden="true" />
          <span>
            Your account has staff rights. They switch on after{" "}
            <Link href="/auth/mfa?next=/dashboard" className="link">
              two-step verification
            </Link>
            .
          </span>
        </p>
      ) : null}
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-lg font-semibold">Your learning</h2>
          {courses.length === 0 ? (
            <p className="text-muted">No courses are published yet. They appear here once their lessons are approved.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {courses.map((c) => (
                <li key={c.slug} className="flex flex-col gap-2.5 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link href={`/courses/${c.slug}`} className="font-medium hover:text-accent-strong">
                      {c.title}
                    </Link>
                    <span className={`chip ${c.completed >= c.lessons ? "text-ok" : c.completed > 0 ? "text-signal" : ""}`}>
                      {c.completed === 0 ? "Not started" : c.completed >= c.lessons ? "Complete" : "In progress"}
                    </span>
                  </div>
                  <ProgressBar value={c.completed} total={c.lessons} label="Lessons completed" />
                </li>
              ))}
            </ul>
          )}
        </Card>
        {access.can("courses.learn") ? (
          <Card>
            <h2 className="text-lg font-semibold">Labs</h2>
            <div className="flex flex-col gap-1">
              <Link href="/labs/subnetting" className="font-medium hover:text-accent-strong">
                Subnetting lab
              </Link>
              <p className="text-sm text-muted">Generated questions with worked answers, and a subnet calculator.</p>
            </div>
            <Link href="/labs/subnetting" className="btn btn-primary self-start">
              Open the lab
            </Link>
          </Card>
        ) : null}
      </div>
    </Page>
  );
}
