import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page } from "@/components/page";
import { safeNextPath } from "@/lib/security/redirect";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; notice?: string }> }) {
  const { next, error, notice } = await searchParams;
  return (
    <Page title="Sign in">
      {error === "link" ? (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          That link has already been used or has expired. If you have already confirmed your e-mail address,
          just sign in below. To reset your password, ask for a new link.
        </p>
      ) : null}
      {notice === "confirmed" ? (
        <p role="status" className="rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm">
          Your e-mail address is confirmed. Sign in to continue.
        </p>
      ) : null}
      <Card>
        <LoginForm next={safeNextPath(next)} />
        <div className="flex justify-between text-sm">
          <Link href="/forgot-password" className="text-accent hover:underline">
            Forgot your password?
          </Link>
          <Link href="/signup" className="text-accent hover:underline">
            Create an account
          </Link>
        </div>
      </Card>
    </Page>
  );
}
