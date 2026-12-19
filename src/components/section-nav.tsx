"use client";

import { useEffect, useState } from "react";

/**
 * The lesson's sections as a numbered list of links. The section being read is marked (and
 * announced with aria-current) as you scroll, using an IntersectionObserver on the headings.
 */
export function SectionNav({ sections }: { sections: { id: string; title: string }[] }) {
  const [active, setActive] = useState<string | null>(sections[0]?.id ?? null);

  useEffect(() => {
    const headings = sections.map((s) => document.getElementById(s.id)).filter((h): h is HTMLElement => !!h);
    if (headings.length === 0) return;
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        // The first heading in reading order that is on screen; otherwise keep the last one passed.
        const first = sections.find((s) => visible.has(s.id));
        if (first) setActive(first.id);
        else {
          const passed = headings.filter((h) => h.getBoundingClientRect().top < 0).pop();
          if (passed) setActive(passed.id);
        }
      },
      { rootMargin: "-80px 0px -55% 0px" },
    );
    headings.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [sections]);

  const activeIndex = sections.findIndex((s) => s.id === active);
  return (
    // The sections as stations on a line: passed stations filled, the current one lit.
    <ol className="relative flex flex-col">
      <span aria-hidden="true" className="absolute top-4 bottom-4 left-[19px] w-[2px] rounded-full bg-line-strong" />
      {sections.map((s, i) => {
        const on = i === activeIndex;
        const passed = i < activeIndex;
        return (
          <li key={s.id} className="relative">
            <a
              href={`#${s.id}`}
              aria-current={on ? "location" : undefined}
              onClick={() => setActive(s.id)}
              className={`group flex items-start gap-3 rounded-lg py-2 pr-3 pl-3 text-[0.9375rem] leading-snug transition-colors ${
                on ? "bg-accent/10 text-foreground" : "text-muted hover:bg-white/[0.03] hover:text-foreground"
              }`}
            >
              <span
                aria-hidden="true"
                className={`relative z-10 mt-[3px] grid size-[16px] shrink-0 place-items-center rounded-full border-2 bg-background ${
                  on
                    ? "border-magenta shadow-[0_0_0_4px_rgb(226_123_255/0.18)]"
                    : passed
                      ? "border-accent-strong bg-accent-strong"
                      : "border-control group-hover:border-foreground/60"
                }`}
              >
                {on ? <span className="size-1.5 rounded-full bg-foreground" /> : null}
              </span>
              <span className={`w-4 shrink-0 tabular-nums ${on ? "text-accent-strong" : ""}`}>{i + 1}</span>
              <span>{s.title}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}
