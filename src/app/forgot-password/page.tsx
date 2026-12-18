import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Reset password" };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <AuthShell
      title="Reset your password"
      intro="We will e-mail you a link that works once and expires in one hour."
    >
      {error === "link" ? (
        <p
          role="alert"
          className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          That reset link has already been used, has expired, or was opened in a
          different browser from the one you asked for it in. Ask for a new link
          below and open it in this browser.
        </p>
      ) : null}
      <ForgotForm />
    </AuthShell>
  );
}
