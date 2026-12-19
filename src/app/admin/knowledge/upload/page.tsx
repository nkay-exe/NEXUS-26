import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page } from "@/components/page";
import { requirePermission } from "@/modules/identity";
import { getVersion, listSources } from "@/modules/knowledge";
import { UploadForm } from "./upload-form";

export const metadata: Metadata = { title: "Upload knowledge" };

export default async function UploadPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  await requirePermission("knowledge.submit", "/admin/knowledge/upload");
  const from = (await searchParams).from;
  const base = from && /^[0-9a-f-]{36}$/.test(from) ? await getVersion(from) : null;
  const sources = (await listSources()).filter((s) => !s.withdrawn_at);

  if (!base && sources.length === 0) {
    return (
      <Page width="wide" title="Upload knowledge">
        <p>
          Register a source first.{" "}
          <Link href="/admin/knowledge/sources" className="link">Sources and licences</Link>
        </p>
      </Page>
    );
  }
  return (
    <Page
      width="wide"
      title={base ? "Upload a new version" : "Upload knowledge"}
      intro="Markdown and plain text for now. PDF parsing is a later addition. The document is split into chunks by its headings and checked automatically; a person then reviews it."
    >
      <Card>
        <UploadForm
          sources={sources.map((s) => ({ id: s.id, name: s.name }))}
          document={base ? base.document : undefined}
        />
      </Card>
    </Page>
  );
}
