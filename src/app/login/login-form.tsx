"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { signIn } from "@/modules/identity/actions";
import type { FormState } from "@/modules/identity/schemas";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="E-mail" name="email" type="email" autoComplete="email" inputMode="email" state={state} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" state={state} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
