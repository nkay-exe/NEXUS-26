import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page } from "@/components/page";
import { requireUser } from "@/modules/identity";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const access = await requireUser("/dashboard");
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
        <p className="text-muted">
          No courses yet. The first Network Engineering course is built in a later phase; it will appear here when it
          is ready.
        </p>
      </Card>
    </Page>
  );
}
