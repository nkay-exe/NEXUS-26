"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { approveVersion, reviewVersion } from "@/modules/knowledge/actions";
import type { FormState } from "@/modules/identity/schemas";

const area = "px-3 py-2";

export function ReviewForm({ versionId }: { versionId: string }) {
  const [state, action] = useActionState<FormState, FormData>(reviewVersion, {});
  if (state.ok) return <FormMessage state={state} />;
  const err = state.fieldErrors?.note?.[0];
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="versionId" value={versionId} />
      <label htmlFor="note" className="text-sm font-medium">What did you check?</label>
      <textarea
        id="note"
        name="note"
        rows={3}
        className={area}
        placeholder="Licence confirmed; tables and command blocks intact; checked section 3 against the RFC."
        aria-invalid={err ? true : undefined}
        aria-describedby={err ? "note-error" : undefined}
      />
      {err ? <p id="note-error" className="text-sm text-danger">{err}</p> : null}
      <div className="flex gap-3">
        <button name="decision" value="pass" className="btn btn-primary">
          Mark as human-reviewed
        </button>
        <button name="decision" value="reject" className="rounded-md border border-danger px-4 py-2 font-medium text-danger">
          Reject
        </button>
      </div>
    </form>
  );
}

export function ApproveForm({ versionId, rule }: { versionId: string; rule: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(approveVersion, {});
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="versionId" value={versionId} />
      <label htmlFor="approve-note" className="text-sm font-medium">Approval note (optional)</label>
      <textarea id="approve-note" name="note" rows={2} className={area} />
      {rule ? (
        <SubmitButton pendingText="Approving…">Approve for search</SubmitButton>
      ) : (
        <p className="text-sm text-muted">
          This is our own content and you reviewed it yourself. A second person can approve it now, or you can
          approve it after a re-read at least 48 hours after your review. (While you are the only person who
          can approve, you can approve your own reviews straight away.)
        </p>
      )}
    </form>
  );
}
