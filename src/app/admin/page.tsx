import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page } from "@/components/page";
import { requireAnyPermission } from "@/modules/identity";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome() {
  const access = await requireAnyPermission(["admin.access", "knowledge.read_all"], "/admin");
  const areas: { href: string; name: string; text: string; show: boolean }[] = [
    { href: "/admin/users", name: "Users and roles", text: "Grant and revoke roles. Every change is recorded.", show: access.can("users.read") },
    {
      href: "/admin/knowledge",
      name: "Knowledge Core",
      text: "Review, approve and retire the sources ORION will answer from.",
      show: access.can("knowledge.read_all"),
    },
    {
      href: "/admin/courses",
      name: "Courses",
      text: "Import lessons from the repository and approve quizzes.",
      show: access.can("courses.manage") || access.can("knowledge.approve"),
    },
    { href: "/admin/audit", name: "Audit log", text: "An append-only record of sign-ins and staff actions.", show: access.can("audit.read") },
  ];
  return (
    <Page width="wide" title="Staff area" intro="Manage users and roles, review knowledge, and read the audit log.">
      <ul className="grid gap-4 sm:grid-cols-2">
        {areas
          .filter((a) => a.show)
          .map((a) => (
            <li key={a.href} className="panel relative flex flex-col gap-1.5 p-5 transition-colors hover:border-line-strong">
              <Link
                href={a.href}
                className="font-medium after:absolute after:inset-0 after:rounded-[0.875rem] after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent"
              >
                {a.name}
              </Link>
              <p className="text-sm text-muted">{a.text}</p>
            </li>
          ))}
      </ul>
      <Card>
        <p>Signed in as {access.display_name} with these permissions:</p>
        <p className="flex flex-wrap gap-2">
          {access.permissions.map((p) => (
            <span key={p} className="chip font-mono">
              {p}
            </span>
          ))}
        </p>
        <p className="text-sm text-muted">The course editor and AI usage view are added in later phases.</p>
      </Card>
    </Page>
  );
}
