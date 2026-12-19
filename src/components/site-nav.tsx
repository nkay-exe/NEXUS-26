"use client";

import {
  BookOpen,
  ChevronDown,
  FlaskConical,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { signOut } from "@/modules/identity/actions";
import { BrandMark } from "./brand";

export type NavKey = "dashboard" | "courses" | "labs" | "staff";
const ITEMS: Record<NavKey, { href: string; label: string; icon: LucideIcon }> =
  {
    dashboard: {
      href: "/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
    },
    courses: { href: "/courses", label: "Courses", icon: BookOpen },
    labs: { href: "/labs/subnetting", label: "Labs", icon: FlaskConical },
    staff: { href: "/admin", label: "Staff", icon: ShieldCheck },
  };
// Links on the home page for signed-out visitors. They work from any page.
const PUBLIC_LINKS = [
  { href: "/#pathways", label: "Pathways" },
  { href: "/#how", label: "How it works" },
  { href: "/#labs", label: "Labs" },
];

const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** Closes a popover on Escape (returning focus to its button) and on a click outside it. */
function useDismiss(
  open: boolean,
  close: () => void,
  box: React.RefObject<HTMLElement | null>,
  button: React.RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        button.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!box.current?.contains(t) && !button.current?.contains(t)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, close, box, button]);
}

function SignOutButton({ className }: { className: string }) {
  return (
    <form action={signOut}>
      <button type="submit" className={className}>
        <LogOut className="size-4" aria-hidden="true" />
        Sign out
      </button>
    </form>
  );
}

const menuItem =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-muted transition-colors hover:bg-white/5 hover:text-foreground";

function AccountMenu({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = () => setOpen(false);
  useDismiss(open, close, box, button);
  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label="Account menu"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-line-strong py-1 pr-2.5 pl-1 text-sm transition-colors hover:border-white/30"
      >
        <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-accent to-blue text-xs font-semibold text-accent-contrast">
          {name.slice(0, 1).toUpperCase()}
        </span>
        <span className="max-w-[9rem] truncate">{name}</span>
        <ChevronDown
          className={`size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <div
          ref={box}
          id={id}
          className="absolute right-0 mt-2 w-56 origin-top-right rounded-2xl border border-line-strong bg-surface/98 p-1.5 shadow-2xl shadow-black/70 backdrop-blur-xl"
        >
          <Link href="/account" className={menuItem} onClick={close}>
            <UserRound className="size-4" aria-hidden="true" /> Account
          </Link>
          <Link href="/account/password" className={menuItem} onClick={close}>
            <KeyRound className="size-4" aria-hidden="true" /> Change password
          </Link>
          <div className="my-1 h-px bg-line" />
          <SignOutButton className={menuItem} />
        </div>
      ) : null}
    </div>
  );
}

export function SiteNav({
  items,
  name,
}: {
  items: NavKey[];
  name: string | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const sheetId = useId();
  const signedIn = name !== null;
  const close = () => setOpen(false);
  useDismiss(open, close, sheet, button);

  return (
    <div className="glass relative mx-auto flex bg-[rgb(16_13_28/0.92)] h-14 w-full max-w-6xl items-center justify-between gap-4 rounded-full px-3 pl-5 shadow-lg shadow-black/30">
      <Link
        href={signedIn ? "/dashboard" : "/"}
        className="flex shrink-0 items-center gap-2 rounded-full font-semibold tracking-tight"
      >
        <BrandMark className="size-6" />
        <span>
          NEXUS <span className="font-normal text-muted">26</span>
        </span>
      </Link>

      <nav aria-label="Main" className="hidden md:block">
        <ul className="flex items-center gap-1 text-sm">
          {signedIn
            ? items.map((k) => {
                const { href, label, icon: Icon } = ITEMS[k];
                const active = isActive(pathname, href);
                return (
                  <li key={k}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className="relative flex items-center gap-2 rounded-full px-3.5 py-1.5 text-muted transition-colors hover:text-foreground aria-[current=page]:bg-white/8 aria-[current=page]:text-foreground"
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {label}
                    </Link>
                  </li>
                );
              })
            : PUBLIC_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="rounded-full px-3.5 py-1.5 text-muted transition-colors hover:text-foreground"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
        </ul>
      </nav>

      <div className="flex items-center gap-2">
        {signedIn ? (
          <div className="hidden md:block">
            <AccountMenu name={name} />
          </div>
        ) : (
          <>
            <Link
              href="/login"
              aria-current={pathname === "/login" ? "page" : undefined}
              className="hidden rounded-full px-3 py-1.5 text-sm text-muted transition-colors hover:text-foreground sm:block"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="btn btn-primary btn-sm hidden min-[360px]:inline-flex"
            >
              Create account
            </Link>
          </>
        )}
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls={sheetId}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
          className="grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-white/5 hover:text-foreground md:hidden"
        >
          {open ? (
            <X className="size-5" aria-hidden="true" />
          ) : (
            <Menu className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {open ? (
        <div
          ref={sheet}
          id={sheetId}
          className="absolute inset-x-0 top-[calc(100%+0.5rem)] rounded-3xl border border-line-strong bg-surface/98 p-2 shadow-2xl shadow-black/70 backdrop-blur-xl md:hidden"
        >
          <nav aria-label="Mobile">
            <ul className="flex flex-col">
              {signedIn
                ? [
                    ...items.map((k) => ITEMS[k]),
                    { href: "/account", label: "Account", icon: UserRound },
                  ].map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        aria-current={
                          isActive(pathname, href) ? "page" : undefined
                        }
                        onClick={close}
                        className="flex items-center gap-3 rounded-2xl px-4 py-3 text-base text-muted hover:bg-white/5 hover:text-foreground aria-[current=page]:bg-white/8 aria-[current=page]:text-foreground"
                      >
                        <Icon className="size-5" aria-hidden="true" />
                        {label}
                      </Link>
                    </li>
                  ))
                : [
                    ...PUBLIC_LINKS,
                    { href: "/login", label: "Sign in" },
                    { href: "/signup", label: "Create account" },
                  ].map((l) => (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        onClick={close}
                        className="block rounded-2xl px-4 py-3 text-base text-muted hover:bg-white/5 hover:text-foreground"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
            </ul>
          </nav>
          {signedIn ? (
            <div className="mt-1 border-t border-line pt-1">
              <SignOutButton className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-base text-muted hover:bg-white/5 hover:text-foreground" />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
