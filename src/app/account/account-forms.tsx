"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { updateDisplayName, updatePassword } from "@/modules/identity/actions";
import type { FormState } from "@/modules/identity/schemas";

export function DisplayNameForm({ current }: { current: string }) {
  const [state, action] = useActionState<FormState, FormData>(updateDisplayName, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="Display name" name="displayName" defaultValue={current} maxLength={80} state={state} />
      <SubmitButton pendingText="Saving…">Save</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(updatePassword, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage state={state} />
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters, with upper and lower case letters and a digit."
        state={state}
      />
      <Field label="Repeat new password" name="confirm" type="password" autoComplete="new-password" state={state} />
      <SubmitButton pendingText="Saving…">Change password</SubmitButton>
    </form>
  );
}
