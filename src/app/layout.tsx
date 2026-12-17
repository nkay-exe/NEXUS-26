import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { headers } from "next/headers";
import { BrandMark } from "@/components/brand";
import { NavLink } from "@/components/nav-link";
import { getAccess } from "@/modules/identity";
import { signOut } from "@/modules/identity/actions";
import "./globals.css";

// Self-hosted at build time by next/font: the browser never contacts Google, and the CSP's font-src 'self' holds.
const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
  display: "swap",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const viewport: Viewport = { themeColor: "#070b14", colorScheme: "dark" };

export const metadata: Metadata = {
  title: { default: "NEXUS 26", template: "%s · NEXUS 26" },
  description: "Engineering learning platform for Network Engineering and Systems & Infrastructure.",
};

async function Nav() {
  const access = await getAccess();
  return (
    <nav aria-label="Main" className="-mr-2 flex items-center gap-1 overflow-x-auto text-sm">
      {access ? (
        <>
          <NavLink href="/dashboard">Dashboard</NavLink>
          {access.can("courses.learn") ? (
            <>
              <NavLink href="/courses">Courses</NavLink>
              <NavLink href="/labs/subnetting">Labs</NavLink>
            </>
          ) : null}
          {access.can("admin.access") || access.can("knowledge.read_all") ? (
            <NavLink href="/admin">Staff</NavLink>
          ) : null}
          <NavLink href="/account">Account</NavLink>
          <form action={signOut} className="ml-1 border-l border-line pl-2">
            <button type="submit" className="rounded-md px-2.5 py-1.5 whitespace-nowrap text-muted transition-colors hover:bg-surface-2/60 hover:text-foreground">
              Sign out
            </button>
          </form>
        </>
      ) : (
        <>
          <NavLink href="/login">Sign in</NavLink>
          <Link href="/signup" className="btn btn-primary btn-sm ml-1 whitespace-nowrap">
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
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <a href="#main" className="sr-only z-50 focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:rounded-md focus:bg-surface-2 focus:px-3 focus:py-2">
          Skip to content
        </a>
        <header className="sticky top-0 z-30 border-b border-line bg-background/80 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
            <Link href="/" className="flex shrink-0 items-center gap-2 rounded-md font-semibold tracking-tight">
              <BrandMark className="size-6 text-foreground" />
              <span>
                NEXUS <span className="font-mono font-medium text-muted">26</span>
              </span>
            </Link>
            <Nav />
          </div>
        </header>
        <div className="flex flex-1 flex-col">{children}</div>
        <footer className="border-t border-line">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm text-muted">
            <span className="flex items-center gap-2">
              <BrandMark className="size-4" />
              Engineering learning for networks and infrastructure
            </span>
            <span className="flex gap-4">
              <Link href="/privacy" className="hover:text-foreground">
                Privacy notice
              </Link>
              <Link href="/terms" className="hover:text-foreground">
                Terms of use
              </Link>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
