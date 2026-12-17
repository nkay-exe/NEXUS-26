"use client";

import { useActionState } from "react";
import { echo, echoAll, Field, FormMessage, SubmitButton } from "@/components/form";
import { registerSource } from "@/modules/knowledge/actions";
import {
  ALLOWED_USES,
  LICENCE_LABELS,
  LICENCE_TYPES,
  RISK_LABELS,
  RISK_TIERS,
  USE_LABELS,
} from "@/modules/knowledge/schemas";
import type { FormState } from "@/modules/identity/schemas";

const select = "rounded-md border border-line bg-surface px-3 py-2";

export function SourceForm() {
  const [state, action] = useActionState<FormState, FormData>(registerSource, {});
  const err = (k: string) => state.fieldErrors?.[k]?.[0];
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="Name" name="name" hint="For example: RFC 791, Internet Protocol" state={state} />
      <Field label="Publisher" name="publisher" hint="For example: IETF" state={state} />
      <Field label="Source link" name="url" type="url" required={false} state={state} />
      <div className="flex flex-col gap-1">
        <label htmlFor="riskTier" className="text-sm font-medium">Kind of source</label>
        <select id="riskTier" name="riskTier" className={select} key={`r-${echo(state, "riskTier")}`} defaultValue={echo(state, "riskTier")}>
          {RISK_TIERS.map((t) => (
            <option key={t} value={t}>{RISK_LABELS[t]}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="licenceType" className="text-sm font-medium">Licence</label>
        <select id="licenceType" name="licenceType" className={select} key={`l-${echo(state, "licenceType")}`} defaultValue={echo(state, "licenceType")} aria-describedby={err("licenceType") ? "licenceType-error" : undefined}>
          {LICENCE_TYPES.map((t) => (
            <option key={t} value={t}>{LICENCE_LABELS[t]}</option>
          ))}
        </select>
        {err("licenceType") ? <p id="licenceType-error" className="text-sm text-danger">{err("licenceType")}</p> : null}
      </div>
      <Field label="Licence link" name="licenceUrl" type="url" required={false} hint="Required for third-party sources." state={state} />
      <Field label="Licence expires on" name="licenceExpiresOn" type="date" required={false} state={state} />
      <div className="flex flex-col gap-1">
        <label htmlFor="licenceNotes" className="text-sm font-medium">Licence notes</label>
        <textarea id="licenceNotes" name="licenceNotes" rows={3} maxLength={2000} className={select} defaultValue={echo(state, "licenceNotes")} />
      </div>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm font-medium">Allowed uses</legend>
        {ALLOWED_USES.map((u) => (
          <label key={u} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="allowedUses"
              value={u}
              key={`${u}-${String(echoAll(state, "allowedUses"))}`}
              defaultChecked={echoAll(state, "allowedUses")?.includes(u) ?? u !== "quotation"}
            /> {USE_LABELS[u]}
          </label>
        ))}
        {err("allowedUses") ? <p className="text-sm text-danger">{err("allowedUses")}</p> : null}
      </fieldset>
      <SubmitButton pendingText="Registering…">Register source</SubmitButton>
    </form>
  );
}
