import { NavLink } from "@/components/nav-link";
import { requireAnyPermission } from "@/modules/identity";

/** The staff area: admins, and reviewers for the Knowledge Core. Staff rights exist only at aal2 (MFA). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const access = await requireAnyPermission(["admin.access", "knowledge.read_all", "courses.manage"], "/admin");
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col pt-6">
      <nav aria-label="Admin" className="mx-4 flex gap-1 overflow-x-auto border-b border-line pb-3 text-sm">
        <span className="mr-2 flex items-center gap-2 pr-3 text-xs whitespace-nowrap text-signal">
          <span className="led" aria-hidden="true" />
          Staff area
        </span>
        <NavLink href="/admin" exact variant="sub">
          Overview
        </NavLink>
        {access.can("users.read") ? (
          <NavLink href="/admin/users" variant="sub">
            Users and roles
          </NavLink>
        ) : null}
        {access.can("knowledge.read_all") ? (
          <NavLink href="/admin/knowledge" variant="sub">
            Knowledge Core
          </NavLink>
        ) : null}
        {access.can("courses.manage") || access.can("knowledge.approve") ? (
          <NavLink href="/admin/courses" variant="sub">
            Courses
          </NavLink>
        ) : null}
        {access.can("audit.read") ? (
          <NavLink href="/admin/audit" variant="sub">
            Audit log
          </NavLink>
        ) : null}
      </nav>
      {children}
    </div>
  );
}
