"use client";

import { useFormStatus } from "react-dom";
import type { FormState } from "@/modules/identity/schemas";

export function Field({
  label,
  name,
  type = "text",
  autoComplete,
  state,
  hint,
  defaultValue,
  required = true,
  inputMode,
  maxLength,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  state?: FormState;
  hint?: string;
  defaultValue?: string;
  required?: boolean;
  inputMode?: "numeric" | "email" | "text";
  maxLength?: number;
}) {
  const errors = state?.fieldErrors?.[name];
  const echoed = type === "password" ? undefined : state?.values?.[name];
  const value = typeof echoed === "string" ? echoed : defaultValue;
  const describedBy = [hint ? `${name}-hint` : null, errors?.length ? `${name}-error` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={required}
        defaultValue={value}
        inputMode={inputMode}
        maxLength={maxLength}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={describedBy || undefined}
        className="rounded-md border border-line bg-surface px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-accent aria-invalid:border-danger"
      />
      {hint ? (
        <p id={`${name}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {errors?.length ? (
        <p id={`${name}-error`} className="text-sm text-danger">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitButton({ children, pendingText }: { children: React.ReactNode; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-accent px-4 py-2 font-medium text-accent-contrast transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
    >
      {pending ? (pendingText ?? "Working…") : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state.error) {
    return (
      <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="rounded-md border border-ok/40 bg-ok/10 px-3 py-2 text-sm">
        {state.message}
      </p>
    );
  }
  return null;
}

/** Value previously submitted for a select, textarea or checkbox group, for refilling after an error. */
export function echo(state: FormState, name: string): string | undefined {
  const v = state.values?.[name];
  return typeof v === "string" ? v : undefined;
}

export function echoAll(state: FormState, name: string): string[] | undefined {
  const v = state.values?.[name];
  return v === undefined ? undefined : Array.isArray(v) ? v : [v];
}
