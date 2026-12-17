"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

/**
 * A titled horizontal row that scrolls by itself (swipe, trackpad, or the links inside with the
 * keyboard), with Previous / Next buttons that appear only when there is more to see. The page
 * never scrolls sideways: only this row does.
 */
export function Carousel({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const row = useRef<HTMLUListElement>(null);
  const headingId = useId();
  const [edges, setEdges] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [measure]);

  const page = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: reduce ? "auto" : "smooth" });
  };

  const arrow =
    "grid size-9 place-items-center rounded-full border border-line-strong text-foreground transition-colors hover:border-white/30 hover:bg-white/5 disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 id={headingId} className="text-2xl font-semibold">
          {title}
        </h2>
        <div className="flex items-center gap-3">
          {action}
          {edges.start && edges.end ? null : (
            <div className="hidden gap-2 sm:flex">
              <button
                type="button"
                onClick={() => page(-1)}
                disabled={edges.start}
                className={arrow}
                aria-label={`Scroll ${title} back`}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => page(1)}
                disabled={edges.end}
                className={arrow}
                aria-label={`Scroll ${title} forward`}
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
      <ul
        ref={row}
        aria-labelledby={headingId}
        className="scrollbar-none -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pt-1 pb-6"
      >
        {children}
      </ul>
    </section>
  );
}

/** One item in a Carousel. */
export function CarouselItem({ children }: { children: React.ReactNode }) {
  return <li className="w-[80%] shrink-0 snap-start sm:w-[44%] lg:w-[calc((100%-3rem)/4)]">{children}</li>;
}
