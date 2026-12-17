import type { Metadata } from "next";
import { Card, Page } from "@/components/page";
import { requireAnyPermission } from "@/modules/identity";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome() {
  const access = await requireAnyPermission(["admin.access", "knowledge.read_all"], "/admin");
  return (
    <Page title="Staff area" intro="Manage users and roles, review knowledge, and read the audit log.">
      <Card>
        <p>
          Signed in as {access.display_name} with: {access.permissions.join(", ")}.
        </p>
        <p className="text-muted">
          The course editor and AI usage view are added in later phases.
        </p>
      </Card>
    </Page>
  );
}
