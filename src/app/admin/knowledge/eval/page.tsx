import type { Metadata } from "next";
import { Card, Page } from "@/components/page";
import { requirePermission } from "@/modules/identity";
import { getEval, listVersions } from "@/modules/knowledge";
import { runEval } from "@/modules/knowledge/actions";
import { EvalQuestionForm } from "./eval-forms";

export const metadata: Metadata = { title: "Retrieval evaluation" };

export default async function EvalPage() {
  const access = await requirePermission("knowledge.read_all", "/admin/knowledge/eval");
  const [state, approved] = await Promise.all([getEval(), listVersions("approved")]);
  const docs = [...new Map(approved.map((v) => [v.document_id, { id: v.document_id, title: v.title }])).values()];
  const last = state.last_run;
  const pct = last && last.questions > 0 ? Math.round((100 * last.hits) / last.questions) : null;

  return (
    <Page
      title="Retrieval evaluation"
      intro="Reviewer-written questions with the passage that should be found. The proposed target is the right passage in the top 8 for at least 85% of questions (Phase 3 asks for at least 50 questions)."
    >
      <Card>
        <h2 className="font-semibold">Latest run</h2>
        {last ? (
          <>
            <p>
              <span className="text-2xl font-semibold">{pct}%</span> found in the top {last.k} ({last.hits} of{" "}
              {last.questions}) · keyword search · {last.run_at.replace("T", " ").slice(0, 16)} UTC
            </p>
            <ul className="text-sm">
              {last.details.filter((d) => !d.hit).map((d) => (
                <li key={d.question} className="text-danger">Missed: {d.question}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-muted">No runs yet.</p>
        )}
        {access.can("knowledge.review") ? (
          <form action={runEval}>
            <button className="rounded-md bg-accent px-4 py-2 font-medium text-accent-contrast" disabled={state.questions.length === 0}>
              Run evaluation ({state.questions.length} questions)
            </button>
          </form>
        ) : null}
      </Card>
      {access.can("knowledge.review") && docs.length > 0 ? (
        <Card>
          <h2 className="font-semibold">Add a question</h2>
          <EvalQuestionForm documents={docs} />
        </Card>
      ) : null}
      <Card>
        <h2 className="font-semibold">Questions ({state.questions.length})</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {state.questions.map((q) => (
            <li key={q.id}>
              {q.question} <span className="text-muted">→ {q.document_title}: “{q.expected_phrase}”</span>
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  );
}
