import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/page";
import { requirePermission } from "@/modules/identity";
import { searchKnowledge, searchSchema } from "@/modules/knowledge";

export const metadata: Metadata = { title: "Search tester" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePermission("knowledge.read_all", "/admin/knowledge/search");
  const parsed = searchSchema.safeParse({ q: (await searchParams).q ?? "" });
  const hits = parsed.success ? await searchKnowledge(parsed.data.q, undefined, 8) : [];
  return (
    <Page
      title="Search tester"
      intro="Shows exactly what learner search (and later ORION) can find: approved content only, with its citation. Keyword search for now; meaning-based search is added with the Voyage key."
    >
      <form className="flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">Question or keywords</label>
        <input id="q" name="q" defaultValue={parsed.success ? parsed.data.q : ""} placeholder="How many hosts are in a /26?" className="flex-1 rounded-md border border-line bg-surface px-3 py-2" />
        <button className="rounded-md bg-accent px-4 py-2 font-medium text-accent-contrast">Search</button>
      </form>
      {parsed.success && hits.length === 0 ? <p className="text-muted">No approved passages match.</p> : null}
      <ol className="flex flex-col gap-3">
        {hits.map((h, i) => (
          <li key={h.chunk_id} className="rounded-lg border border-line bg-surface p-4">
            <div className="mb-1 text-xs text-muted">
              #{i + 1} · score {h.rank.toFixed(3)} · {h.heading_path.join(" › ")}
            </div>
            <pre className="font-mono text-sm whitespace-pre-wrap">{h.content}</pre>
            <p className="mt-2 text-xs text-muted">
              Source: {h.document_title} v{h.version_number}, {h.source_name} ({h.publisher})
              {h.source_url ? (<> · <Link href={h.source_url} className="text-accent hover:underline" target="_blank" rel="noreferrer">link</Link></>) : null}
            </p>
          </li>
        ))}
      </ol>
    </Page>
  );
}
