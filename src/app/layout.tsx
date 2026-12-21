import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Bricolage_Grotesque, Caveat, Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import { BrandMark } from "@/components/brand";
import { PageTransition } from "@/components/page-transition";
import { SiteNav, type NavKey } from "@/components/site-nav";
import { getAccess } from "@/modules/identity";
import "./globals.css";

// Self-hosted at build time by next/font: the browser never contacts Google, and the CSP's font-src 'self' holds.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
// Headlines: a grotesque with optical size and width axes, so large titles can tighten up.
const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
  axes: ["opsz", "wdth"],
});
// Margin notes only, like an engineer's pencil annotations.
const hand = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "swap", weight: ["500", "700"] });

export const viewport: Viewport = { themeColor: "#0a0812", colorScheme: "dark" };

export const metadata: Metadata = {
  title: { default: "NEXUS 26", template: "%s · NEXUS 26" },
  description: "Engineering learning platform for Network Engineering and Systems & Infrastructure.",
};

/** Works out which sections this person may see. Hiding a link is not security: every page checks again. */
async function Header() {
  const access = await getAccess();
  const items: NavKey[] = [];
  if (access) {
    items.push("dashboard");
    if (access.can("courses.learn")) items.push("courses", "labs");
    if (access.can("admin.access") || access.can("knowledge.read_all")) items.push("staff");
  }
  return (
    <header className="site-header sticky top-0 z-40 bg-gradient-to-b from-background via-background/85 to-transparent px-3 pt-3 pb-3 sm:px-4">
      <SiteNav items={items} name={access ? (access.display_name ?? "Learner") : null} />
    </header>
  );
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Reading headers makes every page render per request, which the CSP nonce requires.
  await headers();
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${display.variable} ${hand.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <a
          href="#main"
          className="sr-only z-50 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:rounded-full focus:bg-surface-2 focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <Header />
        <div className="page-enter flex flex-1 flex-col">
          <PageTransition>{children}</PageTransition>
        </div>
        <footer className="mt-16 border-t border-line">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted">
            <span className="flex items-center gap-2">
              <BrandMark className="size-5" />
              NEXUS 26: engineering learning for networks and infrastructure
            </span>
            <nav aria-label="Legal" className="flex gap-5">
              <Link href="/privacy" className="hover:text-foreground">
                Privacy notice
              </Link>
              <Link href="/terms" className="hover:text-foreground">
                Terms of use
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
