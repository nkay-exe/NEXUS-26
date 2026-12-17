"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * A navigation link that marks itself as the current page (aria-current) so both
 * screen readers and the visual style show where you are.
 * `exact` matches only the href itself; otherwise any page below it counts too.
 */
export function NavLink({
  href,
  children,
  exact = false,
  variant = "main",
}: {
  href: string;
  children: React.ReactNode;
  exact?: boolean;
  variant?: "main" | "sub";
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  const base =
    variant === "main"
      ? "rounded-md px-2.5 py-1.5 text-muted transition-colors hover:bg-surface-2/60 hover:text-foreground aria-[current=page]:bg-surface-2 aria-[current=page]:text-foreground"
      : "whitespace-nowrap rounded-full border border-transparent px-3 py-1 text-muted transition-colors hover:text-foreground aria-[current=page]:border-line-strong aria-[current=page]:bg-surface-2 aria-[current=page]:text-foreground";
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={base}>
      {children}
    </Link>
  );
}
