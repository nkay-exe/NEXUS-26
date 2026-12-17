"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { addEvalQuestion } from "@/modules/knowledge/actions";
import type { FormState } from "@/modules/identity/schemas";

export function EvalQuestionForm({ documents }: { documents: { id: string; title: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(addEvalQuestion, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage state={state} />
      <Field label="Learner question" name="question" state={state} />
      <div className="flex flex-col gap-1">
        <label htmlFor="documentId" className="text-sm font-medium">Document that should answer it</label>
        <select id="documentId" name="documentId" className="rounded-md border border-line bg-surface px-3 py-2">
          {documents.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
        </select>
      </div>
      <Field label="Phrase the right passage contains" name="phrase" hint="A few exact words from the passage." state={state} />
      <SubmitButton pendingText="Adding…">Add question</SubmitButton>
    </form>
  );
}
