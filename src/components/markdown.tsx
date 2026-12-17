import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Renders reviewed lesson Markdown. Raw HTML in the source is not rendered (react-markdown's default). */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="lesson flex flex-col gap-4 leading-relaxed">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h2 className="sr-only">{children}</h2>,
          h2: ({ children }) => <h2 className="mt-4 text-xl font-semibold tracking-tight">{children}</h2>,
          h3: ({ children }) => <h3 className="mt-2 text-lg font-semibold">{children}</h3>,
          ul: ({ children }) => <ul className="flex list-disc flex-col gap-1 pl-6">{children}</ul>,
          ol: ({ children }) => <ol className="flex list-decimal flex-col gap-1 pl-6">{children}</ol>,
          a: ({ href, children }) => (
            <a href={href} className="break-words text-accent underline" rel="noopener noreferrer" target="_blank">
              {children}
            </a>
          ),
          pre: ({ children }) => (
            <pre className="overflow-x-auto rounded-md border border-line bg-background p-3 font-mono text-sm">{children}</pre>
          ),
          code: ({ children, className }) =>
            className ? (
              <code className={className}>{children}</code>
            ) : (
              <code className="rounded bg-background px-1 py-0.5 font-mono text-[0.9em]">{children}</code>
            ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border-b border-line px-2 py-1.5 text-left font-semibold">{children}</th>,
          td: ({ children }) => <td className="border-b border-line px-2 py-1.5 align-top">{children}</td>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
