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
    <Page title={`Welcome, ${access.display_name ?? "learner"}`}>
      {access.needsMfa ? (
        <Card>
          <p>
            Your account has staff rights. They switch on after{" "}
            <Link href="/auth/mfa?next=/dashboard" className="text-accent underline">
              two-step verification
            </Link>
            .
          </p>
        </Card>
      ) : null}
      <Card>
        <h2 className="font-semibold">Your learning</h2>
        {courses.length === 0 ? (
          <p className="text-muted">No courses are published yet. They appear here once their lessons are approved.</p>
        ) : (
          courses.map((c) => (
            <div key={c.slug} className="flex flex-col gap-2">
              <Link href={`/courses/${c.slug}`} className="font-medium hover:underline">
                {c.title}
              </Link>
              <ProgressBar value={c.completed} total={c.lessons} label="Lessons completed" />
            </div>
          ))
        )}
      </Card>
      {access.can("courses.learn") ? (
        <Card>
          <h2 className="font-semibold">Labs</h2>
          <p className="text-muted">
            <Link href="/labs/subnetting" className="text-accent underline">
              Subnetting lab
            </Link>
            : generated questions with worked answers, and a subnet calculator.
          </p>
        </Card>
      ) : null}
    </Page>
  );
}
