"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { generateProblem } from "@/modules/labs/subnet";
import { checkSubnetAnswer, type LabCheck } from "@/modules/learning/actions";

const newSeed = () => 1 + Math.floor(Math.random() * 2_000_000_000);

export function Practice() {
  const router = useRouter();
  const [seed, setSeed] = useState<number | null>(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<LabCheck | null>(null);
  const [streak, setStreak] = useState(0);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const problem = seed === null ? null : generateProblem(seed);

  function next() {
    setSeed(newSeed());
    setAnswer("");
    setResult(null);
    requestAnimationFrame(() => input.current?.focus());
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (seed === null || !answer.trim() || result) return;
    startTransition(async () => {
      const r = await checkSubnetAnswer(seed, answer);
      setResult(r);
      if ("correct" in r) setStreak((s) => (r.correct ? s + 1 : 0));
      router.refresh();
    });
  }

  return (
    <section aria-labelledby="practice-title" className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="practice-title" className="text-lg font-semibold">
          Practice
        </h2>
        {streak > 1 ? <p className="text-sm text-ok">Streak: {streak}</p> : null}
      </div>
      {!problem ? (
        <button
          type="button"
          onClick={next}
          className="self-start rounded-md bg-accent px-4 py-2 font-medium text-accent-contrast hover:opacity-90"
        >
          Start practising
        </button>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <p className="text-lg" id="problem">
            {problem.question}
          </p>
          <div className="flex flex-col gap-1">
            <label htmlFor="answer" className="text-sm font-medium">
              Your answer
            </label>
            <input
              id="answer"
              ref={input}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={!!result}
              autoComplete="off"
              spellCheck={false}
              maxLength={64}
              aria-describedby="answer-format"
              className="rounded-md border border-line bg-surface px-3 py-2 font-mono outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
            <p id="answer-format" className="text-sm text-muted">
              {problem.format}
            </p>
          </div>
          {result ? (
            "error" in result ? (
              <p role="alert" className="text-sm text-danger">
                {result.error}
              </p>
            ) : (
              <div
                role="status"
                className={`flex flex-col gap-1 rounded-md border px-3 py-2 text-sm ${result.correct ? "border-ok/40 bg-ok/10" : "border-danger/40 bg-danger/10"}`}
              >
                <p className="font-medium">{result.correct ? "Correct." : `Not quite. The answer is ${result.answer}.`}</p>
                <p>{result.explanation}</p>
              </div>
            )
          ) : null}
          <div className="flex gap-3">
            {result ? (
              <button
                type="button"
                onClick={next}
                className="rounded-md bg-accent px-4 py-2 font-medium text-accent-contrast hover:opacity-90"
              >
                Next question
              </button>
            ) : (
              <button
                type="submit"
                disabled={pending || !answer.trim()}
                className="rounded-md bg-accent px-4 py-2 font-medium text-accent-contrast hover:opacity-90 disabled:opacity-60"
              >
                {pending ? "Checking…" : "Check"}
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
