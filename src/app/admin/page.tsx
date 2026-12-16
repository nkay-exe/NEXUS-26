import type { Metadata } from "next";
import { Card, Page } from "@/components/page";
import { requirePermission } from "@/modules/identity";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome() {
  const access = await requirePermission("admin.access", "/admin");
  return (
    <Page title="Admin" intro="Manage users and roles, and review the audit log.">
      <Card>
        <p>
          Signed in as {access.display_name} with: {access.permissions.join(", ")}.
        </p>
        <p className="text-muted">
          The knowledge review queue, course editor and AI usage view are added in later phases.
        </p>
      </Card>
    </Page>
  );
}
