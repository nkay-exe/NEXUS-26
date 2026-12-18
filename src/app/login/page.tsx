import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { SocialSignIn } from "@/components/social-sign-in";
import { safeNextPath } from "@/lib/security/redirect";
import { getEnabledOAuthProviders } from "@/modules/identity/oauth-server";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; notice?: string }>;
}) {
  const { next, error, notice } = await searchParams;
  const providers = await getEnabledOAuthProviders();
  return (
    <AuthShell title="Sign in">
      {error === "link" ? (
        <p
          role="alert"
          className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          That link has already been used or has expired. If you have already
          confirmed your e-mail address, just sign in below. To reset your
          password, ask for a new link.
        </p>
      ) : null}
      {notice === "confirmed" ? (
        <p
          role="status"
          className="rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm"
        >
          Your e-mail address is confirmed. Sign in to continue.
        </p>
      ) : null}
      {error === "oauth" ? (
        <p
          role="alert"
          className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          That sign-in did not complete. Try again, or sign in with your e-mail
          and password.
        </p>
      ) : null}
      <SocialSignIn
        providers={providers}
        next={next ? safeNextPath(next) : undefined}
      />
      <LoginForm next={safeNextPath(next)} />
      <div className="flex justify-between text-sm">
        <Link href="/forgot-password" className="link">
          Forgot your password?
        </Link>
        <Link href="/signup" className="link">
          Create an account
        </Link>
      </div>
    </AuthShell>
  );
}
