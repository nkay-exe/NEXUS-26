"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form";
import { changeRole } from "@/modules/admin/actions";
import type { Role } from "@/modules/identity/permissions";
import { ROLE_LABELS } from "@/modules/identity/permissions";
import type { FormState } from "@/modules/identity/schemas";

export function RoleForm({ userId, roles, grantable }: { userId: string; roles: Role[]; grantable: Role[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changeRole, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <label className="sr-only" htmlFor={`role-${userId}`}>
        Role
      </label>
      <select id={`role-${userId}`} name="role" className="rounded-md border border-line bg-surface px-2 py-1">
        {grantable.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </select>
      <button name="op" value="grant" disabled={pending} className="rounded-md border border-line px-2 py-1 text-sm">
        Grant
      </button>
      <button
        name="op"
        value="revoke"
        disabled={pending || roles.length === 0}
        className="rounded-md border border-line px-2 py-1 text-sm"
      >
        Revoke
      </button>
      <FormMessage state={state} />
    </form>
  );
}
