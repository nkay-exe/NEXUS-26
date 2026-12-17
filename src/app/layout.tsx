import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { getAccess } from "@/modules/identity";
import { signOut } from "@/modules/identity/actions";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "NEXUS 26", template: "%s · NEXUS 26" },
  description: "Engineering learning platform for Network Engineering and Systems & Infrastructure.",
};

async function Nav() {
  const access = await getAccess();
  return (
    <nav aria-label="Main" className="flex items-center gap-4 text-sm">
      {access ? (
        <>
          <Link href="/dashboard" className="hover:underline">
            Dashboard
          </Link>
          {access.can("courses.learn") ? (
            <>
              <Link href="/courses" className="hover:underline">
                Courses
              </Link>
              <Link href="/labs/subnetting" className="hover:underline">
                Labs
              </Link>
            </>
          ) : null}
          {access.can("admin.access") || access.can("knowledge.read_all") ? (
            <Link href="/admin" className="hover:underline">
              Staff
            </Link>
          ) : null}
          <Link href="/account" className="hover:underline">
            Account
          </Link>
          <form action={signOut}>
            <button type="submit" className="hover:underline">
              Sign out
            </button>
          </form>
        </>
      ) : (
        <>
          <Link href="/login" className="hover:underline">
            Sign in
          </Link>
          <Link href="/signup" className="rounded-md bg-accent px-3 py-1.5 font-medium text-accent-contrast">
            Create account
          </Link>
        </>
      )}
    </nav>
  );
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Reading headers makes every page render per request, which the CSP nonce requires.
  await headers();
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
          Skip to content
        </a>
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" className="font-semibold tracking-tight">
              NEXUS 26
            </Link>
            <Nav />
          </div>
        </header>
        <div className="flex flex-1 flex-col">{children}</div>
        <footer className="border-t border-line py-4 text-center text-sm text-muted">
          <Link href="/privacy" className="hover:underline">
            Privacy notice
          </Link>
          <span aria-hidden="true"> · </span>
          <Link href="/terms" className="hover:underline">
            Terms of use
          </Link>
        </footer>
      </body>
    </html>
  );
}
