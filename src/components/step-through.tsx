"use client";

import { useId, useState } from "react";
import type { Step } from "./lesson-blocks";

/** Walks a learner through a process one step at a time, in the style of the home page packet trace. */
export function StepThrough({ steps, id: anchor }: { steps: Step[]; id?: string }) {
  const [at, setAt] = useState(0);
  const [all, setAll] = useState(false);
  const id = useId();
  const last = steps.length - 1;

  return (
    <figure id={anchor} data-steps="" className="panel my-1 scroll-mt-24 overflow-hidden" aria-labelledby={`${id}-cap`}>
      <figcaption id={`${id}-cap`} className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-sm">
        <span className="flex items-center gap-2 text-muted">
          <span className="led animate-led text-accent" aria-hidden="true" />
          Step through it
        </span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAll((v) => !v)}>
          {all ? "One step at a time" : "Show all steps"}
        </button>
      </figcaption>

      <ol className="flex flex-col">
        {steps.map((s, i) => {
          const shown = all || i <= at;
          const current = !all && i === at;
          if (!shown) return null;
          return (
            <li
              key={i}
              data-step=""
              className={`relative flex gap-3 border-b border-line px-4 py-3 last:border-b-0 ${current ? "bg-accent/5" : ""}`}
              aria-current={current ? "step" : undefined}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs ${
                  current ? "border-accent text-accent" : "border-line-strong text-muted"
                }`}
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <div className="flex flex-col gap-0.5">
                {s.title ? <p className={`font-medium ${current ? "text-accent-strong" : "text-foreground"}`}>{s.title}</p> : null}
                <p className={current || all ? "text-foreground/90" : "text-muted"}>{withCode(s.body)}</p>
              </div>
            </li>
          );
        })}
      </ol>

      {all ? null : (
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5">
          <p className="font-mono text-xs text-muted" aria-live="polite">
            Step {at + 1} of {steps.length}
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAt((v) => Math.max(0, v - 1))} disabled={at === 0}>
              Back
            </button>
            {at < last ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAt((v) => Math.min(last, v + 1))}>
                Next step
              </button>
            ) : (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAt(0)}>
                Start again
              </button>
            )}
          </div>
        </div>
      )}
    </figure>
  );
}

/** Text between backticks in a step is shown as code, as it would be in the lesson's prose. */
function withCode(text: string) {
  return text.split(/(`[^`]+`)/).map((part, i) =>
    part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
      <code key={i} className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[0.85em] whitespace-nowrap text-accent-strong">
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    ),
  );
}
