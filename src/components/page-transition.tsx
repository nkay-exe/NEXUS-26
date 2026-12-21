"use client";

import { usePathname } from "next/navigation";
import { useEffect, ViewTransition } from "react";

/**
 * Set by the browser's Back and Forward buttons. React skips view transitions for those
 * (they restore scroll and form state), so that page gets a plain CSS fade-in instead.
 */
let fromHistory = false;

/**
 * Crossfades the page when the address changes: the old page fades out and the new one
 * rises in, while the header stays put. Keyed by the path so that a refresh of the same
 * page (after a form is saved, say) does not animate.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    const mark = () => {
      fromHistory = true;
    };
    window.addEventListener("popstate", mark);
    return () => window.removeEventListener("popstate", mark);
  }, []);

  useEffect(() => {
    fromHistory = false;
  }, [pathname]);

  return (
    <ViewTransition key={pathname} enter="page-in" exit="page-out" default="none">
      <div className={`flex flex-1 flex-col ${fromHistory ? "page-enter" : ""}`}>{children}</div>
    </ViewTransition>
  );
}
