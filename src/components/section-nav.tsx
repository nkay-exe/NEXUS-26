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

  return (
    <ol className="relative flex flex-col gap-0.5 border-l border-line">
      {sections.map((s, i) => {
        const on = s.id === active;
        return (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={on ? "location" : undefined}
              onClick={() => setActive(s.id)}
              className={`relative -ml-px flex gap-3 rounded-r-lg border-l-2 py-2 pr-3 pl-3.5 text-[0.9375rem] leading-snug transition-colors ${
                on
                  ? "border-accent-strong bg-accent/10 text-foreground"
                  : "border-transparent text-muted hover:border-line-strong hover:bg-white/[0.03] hover:text-foreground"
              }`}
            >
              <span className={`w-4 shrink-0 text-right tabular-nums ${on ? "text-accent-strong" : ""}`}>{i + 1}</span>
              <span>{s.title}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}
