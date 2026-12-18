import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { headingId } from "@/lib/learning/slug";

/** The plain text of rendered Markdown children, so a heading's id matches lessonSections(). */
function plain(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(plain).join("");
  if (node && typeof node === "object" && "props" in node) return plain((node.props as { children?: React.ReactNode }).children);
  return "";
}

/** Renders reviewed lesson Markdown. Raw HTML in the source is not rendered (react-markdown's default). */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="lesson flex flex-col gap-4 text-[1.0625rem] leading-[1.75] text-foreground/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h2 className="sr-only">{children}</h2>,
          h2: ({ children }) => (
            <h2 id={headingId(plain(children))} className="mt-8 scroll-mt-24 text-2xl font-semibold tracking-tight text-foreground">
              {children}
            </h2>
          ),
          h3: ({ children }) => <h3 className="mt-3 text-lg font-semibold text-foreground">{children}</h3>,
          ul: ({ children }) => <ul className="flex list-disc flex-col gap-1.5 pl-6 marker:text-accent">{children}</ul>,
          ol: ({ children }) => <ol className="flex list-decimal flex-col gap-1.5 pl-6 marker:font-mono marker:text-accent">{children}</ol>,
          a: ({ href, children }) => (
            <a href={href} className="break-words link" rel="noopener noreferrer" target="_blank">
              {children}
            </a>
          ),
          pre: ({ children }) => (
            <pre className="overflow-x-auto rounded-lg border border-line bg-background p-4 font-mono text-sm leading-relaxed text-accent-strong">{children}</pre>
          ),
          code: ({ children, className }) =>
            className ? (
              <code className={className}>{children}</code>
            ) : (
              <code className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[0.85em] text-accent-strong">{children}</code>
            ),
          blockquote: ({ children }) => (
            <blockquote className="rounded-r-lg border-l-2 border-line-strong bg-white/[0.03] px-4 py-2 text-foreground">{children}</blockquote>
          ),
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
