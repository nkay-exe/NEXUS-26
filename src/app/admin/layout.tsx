import Link from "next/link";
import { requirePermission } from "@/modules/identity";

/** Every admin page requires admin.access, which only exists for admins at aal2 (MFA). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const access = await requirePermission("admin.access", "/admin");
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 pt-6">
      <nav aria-label="Admin" className="flex gap-4 border-b border-line pb-3 text-sm">
        <Link href="/admin" className="hover:underline">
          Overview
        </Link>
        {access.can("users.read") ? (
          <Link href="/admin/users" className="hover:underline">
            Users and roles
          </Link>
        ) : null}
        {access.can("audit.read") ? (
          <Link href="/admin/audit" className="hover:underline">
            Audit log
          </Link>
        ) : null}
      </nav>
      {children}
    </div>
  );
}
