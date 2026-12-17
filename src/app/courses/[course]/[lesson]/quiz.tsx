"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/form";
import { submitQuiz, type QuizState } from "@/modules/learning/actions";

type Question = { key: string; prompt: string; choices: string[] };

export function Quiz({
  lessonId,
  questions,
  best,
  completed,
}: {
  lessonId: string;
  questions: Question[];
  best: { score: number; total: number } | null;
  completed: boolean;
}) {
  const [state, action] = useActionState<QuizState, FormData>(submitQuiz, {});
  const results = new Map(state.result?.results.map((r) => [r.key, r]));
  return (
    <section aria-labelledby="quiz-title" className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5">
      <div className="flex flex-col gap-1">
        <h2 id="quiz-title" className="text-lg font-semibold">
          Check your understanding
        </h2>
        <p className="text-sm text-muted">
          Score 80% or more to complete the lesson.
          {best ? ` Your best so far: ${best.score} of ${best.total}.` : ""}
          {completed ? " You have completed this lesson; retake it any time." : ""}
        </p>
      </div>
      {state.result ? (
        <p
          role="status"
          className={`rounded-md border px-3 py-2 text-sm ${state.result.passed ? "border-ok/40 bg-ok/10" : "border-danger/40 bg-danger/10"}`}
        >
          {state.result.passed
            ? `Passed: ${state.result.score} of ${state.result.total}. Lesson complete.`
            : `${state.result.score} of ${state.result.total}. Read the explanations below and try again.`}
        </p>
      ) : null}
      {state.error ? (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <form action={action} className="flex flex-col gap-5">
        <input type="hidden" name="lessonId" value={lessonId} />
        {questions.map((q, qi) => {
          const r = results.get(q.key);
          const chosen = state.answers?.[q.key];
          return (
            <fieldset key={`${q.key}-${state.result ? "r" : "q"}`} className="flex flex-col gap-2">
              <legend className="mb-1 font-medium">
                {qi + 1}. {q.prompt}
              </legend>
              {q.choices.map((choice, ci) => {
                const isCorrect = r && r.correct_index === ci;
                const isWrongPick = r && !r.correct && chosen === ci;
                return (
                  <label
                    key={ci}
                    className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 ${
                      isCorrect ? "border-ok bg-ok/10" : isWrongPick ? "border-danger bg-danger/10" : "border-line"
                    }`}
                  >
                    <input type="radio" name={`q:${q.key}`} value={ci} defaultChecked={chosen === ci} required className="mt-1" />
                    <span>
                      {choice}
                      {isCorrect ? <span className="sr-only"> (correct answer)</span> : null}
                      {isWrongPick ? <span className="sr-only"> (your answer, incorrect)</span> : null}
                    </span>
                  </label>
                );
              })}
              {r ? (
                <p className={`text-sm ${r.correct ? "text-ok" : "text-danger"}`}>
                  {r.correct ? "Correct. " : "Not quite. "}
                  <span className="text-foreground">{r.explanation}</span>
                </p>
              ) : null}
            </fieldset>
          );
        })}
        <div>
          <SubmitButton pendingText="Checking…">{state.result ? "Submit again" : "Submit answers"}</SubmitButton>
        </div>
      </form>
    </section>
  );
}
