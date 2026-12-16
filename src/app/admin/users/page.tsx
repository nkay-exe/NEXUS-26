import type { Metadata } from "next";
import { Page } from "@/components/page";
import { listUsers } from "@/modules/admin/users";
import { PRIVILEGED_ROLES, ROLE_LABELS, ROLES, requirePermission } from "@/modules/identity";
import { RoleForm } from "./role-form";

export const metadata: Metadata = { title: "Users and roles" };

export default async function UsersPage() {
  const access = await requirePermission("users.read", "/admin/users");
  const users = await listUsers({ limit: 100 });
  const grantable = ROLES.filter((r) => !PRIVILEGED_ROLES.includes(r) || access.can("roles.grant_privileged"));
  const canChange = access.can("roles.grant_basic");

  return (
    <Page title="Users and roles" intro="Role changes are recorded in the audit log. You cannot change your own roles.">
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              <th scope="col" className="p-3">Name</th>
              <th scope="col" className="p-3">E-mail</th>
              <th scope="col" className="p-3">Roles</th>
              {canChange ? <th scope="col" className="p-3">Change role</th> : null}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-line last:border-0 align-top">
                <td className="p-3">{u.display_name}</td>
                <td className="p-3">{u.email}</td>
                <td className="p-3">{u.roles.map((r) => ROLE_LABELS[r]).join(", ")}</td>
                {canChange ? (
                  <td className="p-3">
                    {u.id === access.user_id ? (
                      <span className="text-muted">You</span>
                    ) : (
                      <RoleForm userId={u.id} roles={u.roles} grantable={grantable} />
                    )}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  );
}
