"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { completeOnboarding } from "@/modules/identity/onboarding";
import type { FormState } from "@/modules/identity/schemas";

function Check({ name, state, children }: { name: string; state: FormState; children: React.ReactNode }) {
  const error = state.fieldErrors?.[name]?.[0];
  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name={name} required className="mt-1" aria-invalid={error ? true : undefined} />
        <span>{children}</span>
      </label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}

export function WelcomeForm({ next, displayName }: { next: string; displayName: string }) {
  const [state, action] = useActionState<FormState, FormData>(completeOnboarding, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next} />
      <Field
        label="Display name"
        name="displayName"
        autoComplete="nickname"
        maxLength={80}
        defaultValue={displayName}
        state={state}
      />
      <Check name="consent" state={state}>
        I have read the{" "}
        <Link href="/privacy" className="text-accent underline" target="_blank">
          privacy notice
        </Link>{" "}
        and agree to my data being processed as it describes.
      </Check>
      <Check name="adult" state={state}>
        I am 18 or older.
      </Check>
      <SubmitButton pendingText="Saving…">Continue</SubmitButton>
    </form>
  );
}
