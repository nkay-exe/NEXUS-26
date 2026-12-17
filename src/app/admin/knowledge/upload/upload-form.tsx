"use client";

import { useActionState } from "react";
import { echo, Field, FormMessage, SubmitButton } from "@/components/form";
import { submitDocument } from "@/modules/knowledge/actions";
import { LEVELS, PATHWAYS } from "@/modules/knowledge/schemas";
import type { FormState } from "@/modules/identity/schemas";

const input = "rounded-md border border-line bg-surface px-3 py-2";

export function UploadForm({
  sources,
  document,
}: {
  sources: { id: string; name: string }[];
  document?: { id: string; title: string; pathway: string; topic: string; level: string };
}) {
  const [state, action] = useActionState<FormState, FormData>(submitDocument, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage state={state} />
      {document ? (
        <>
          <input type="hidden" name="documentId" value={document.id} />
          <input type="hidden" name="title" value={document.title} />
          <input type="hidden" name="pathway" value={document.pathway} />
          <input type="hidden" name="topic" value={document.topic} />
          <input type="hidden" name="level" value={document.level} />
          <p>
            New version of <strong>{document.title}</strong>. The approved version stays in use until this one is
            approved.
          </p>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor="sourceId" className="text-sm font-medium">Source</label>
            <select id="sourceId" name="sourceId" className={input} required key={`s-${echo(state, "sourceId")}`} defaultValue={echo(state, "sourceId")}>
              {sources.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <Field label="Title" name="title" state={state} />
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="pathway" className="text-sm font-medium">Pathway</label>
              <select id="pathway" name="pathway" className={input} key={`p-${echo(state, "pathway")}`} defaultValue={echo(state, "pathway")}>
                {PATHWAYS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <Field label="Topic" name="topic" hint="For example: IP addressing" state={state} />
            <div className="flex flex-col gap-1">
              <label htmlFor="level" className="text-sm font-medium">Level</label>
              <select id="level" name="level" className={input} key={`v-${echo(state, "level")}`} defaultValue={echo(state, "level")}>
                {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>
        </>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor="file" className="text-sm font-medium">File (.md or .txt, up to 1 MB)</label>
        <input id="file" name="file" type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" className="text-sm" />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="text" className="text-sm font-medium">…or paste the text</label>
        <textarea id="text" name="text" rows={10} className={`${input} font-mono text-sm`} key={`t-${state.values ? "e" : "n"}`} defaultValue={echo(state, "text")} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="format" value="text" /> Pasted text is plain text, not Markdown
        </label>
      </div>
      <SubmitButton pendingText="Processing…">Upload and process</SubmitButton>
    </form>
  );
}
