import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { headingId } from "@/lib/learning/slug";
import { type CalloutKind, parseSteps, rehypeLessonBlocks, textOf } from "./lesson-blocks";
import { LessonFigure } from "./diagrams/figures";
import { SIMS } from "./sims";
import { StepThrough } from "./step-through";


/**
 * Renders reviewed lesson Markdown. Raw HTML in the source is not rendered (react-markdown's default).
 * Callouts, hidden answers, step-throughs and simulations follow the conventions in ./lesson-blocks.
 */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="lesson flex flex-col gap-4 text-[1.0625rem] leading-[1.75] text-foreground/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeLessonBlocks]}
        components={{
          h1: ({ children }) => <h2 className="sr-only">{children}</h2>,
          h2: ({ children, node }) => (
            <h2 id={node ? headingId(textOf(node)) : undefined} className="mt-6 scroll-mt-24 text-2xl font-semibold tracking-tight text-foreground">
              {children}
            </h2>
          ),
          h3: ({ children }) => <h3 className="mt-3 text-lg font-semibold text-foreground">{children}</h3>,
          ul: ({ children }) => <ul className="flex list-disc flex-col gap-1.5 pl-6 marker:text-accent">{children}</ul>,
          ol: ({ children }) => <ol className="flex list-decimal flex-col gap-1.5 pl-6 marker:font-mono marker:text-accent">{children}</ol>,
          a: ({ href, children }) =>
            href?.startsWith("/") && !href.startsWith("//") ? (
              <Link href={href} className="link">
                {children}
              </Link>
            ) : (
              <a href={href} className="break-words link" rel="noopener noreferrer" target="_blank">
                {children}
              </a>
            ),
          pre: ({ children, node }) => {
            const code = node?.children[0];
            const lang = code?.type === "element" ? String((code.properties.className as string[] | undefined)?.[0] ?? "") : "";
            if (code && lang === "language-lesson") return null; // page settings, read by lessonMeta()
            if (code && lang === "language-steps") {
              return <StepThrough id={`steps-${String(node?.properties.dataStepsIndex ?? "")}`} steps={parseSteps(textOf(code))} />;
            }
            if (code && lang === "language-figure") return <LessonFigure id={textOf(code).trim()} />;
            const simName = code && lang === "language-sim" ? textOf(code).trim() : "";
            const sim = SIMS[simName];
            if (sim) return <div id={`sim-${simName}`} className="scroll-mt-24">{sim()}</div>;
            return (
              <pre className="overflow-x-auto rounded-lg border border-line bg-background p-4 font-mono text-sm leading-relaxed text-accent-strong">
                {children}
              </pre>
            );
          },
          code: ({ children, className }) =>
            className ? (
              <code className={className}>{children}</code>
            ) : (
              <code className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[0.85em] text-accent-strong">{children}</code>
            ),
          // Callouts are styled from globals.css by data-callout; the label is the first <strong>.
          blockquote: ({ children, node }) => {
            const kind = node?.properties.dataCallout as CalloutKind | undefined;
            return kind ? (
              <blockquote data-callout={kind} className="callout">
                {children}
              </blockquote>
            ) : (
              <blockquote className="rounded-r-lg border-l-2 border-line-strong bg-white/[0.03] px-4 py-2 text-foreground">{children}</blockquote>
            );
          },
          details: ({ children }) => <details data-answer="">{children}</details>,
          strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
          table: ({ children }) => (
            <div className="panel overflow-x-auto">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border-b border-line bg-surface-2 px-3 py-2 text-left font-medium">{children}</th>,
          td: ({ children }) => <td className="border-b border-line px-3 py-2 align-top">{children}</td>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
