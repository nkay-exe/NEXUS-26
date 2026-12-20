import type { Activity } from "@/modules/learning";

/**
 * The learner's own activity as a week-by-day map: one column per week, one square per day, darker
 * to brighter violet as more happened that day (lessons completed + quiz attempts + lab answers).
 * One hue, light steps only, a legend, a title on every square and a table view for screen readers
 * and anyone who wants the numbers.
 */
const STEPS = ["bg-white/[0.06]", "bg-[#3b2f6e]", "bg-[#5a47a8]", "bg-[#8b74f0]", "bg-[#c4b5fd]"];
// One letter per row keeps the column narrow and quiet; the full name is in each row's title.
const WEEKDAYS = [
  ["M", "Monday"],
  ["T", "Tuesday"],
  ["W", "Wednesday"],
  ["T", "Thursday"],
  ["F", "Friday"],
  ["S", "Saturday"],
  ["S", "Sunday"],
] as const;

type Day = Activity["days"][number];
const total = (d: Day) => d.lessons + d.quizzes + d.lab;
const level = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });

function describe(d: Day) {
  const parts = [
    d.lessons ? `${d.lessons} lesson${d.lessons > 1 ? "s" : ""} completed` : "",
    d.quizzes ? `${d.quizzes} quiz attempt${d.quizzes > 1 ? "s" : ""}` : "",
    d.lab ? `${d.lab} lab answer${d.lab > 1 ? "s" : ""}` : "",
  ].filter(Boolean);
  return `${fmt(d.day, { weekday: "short", day: "numeric", month: "short" })}: ${parts.join(", ") || "nothing"}`;
}

export function ActivityMap({ days }: { days: Day[] }) {
  // Pad the start so the first column begins on a Monday.
  const first = new Date(`${days[0]?.day}T00:00:00Z`).getUTCDay();
  const pad = (first + 6) % 7;
  const cells: (Day | null)[] = [...Array<null>(pad).fill(null), ...days];
  const weeks: (Day | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const active = days.filter((d) => total(d) > 0);
  const sum = (k: "lessons" | "quizzes" | "lab") => days.reduce((n, d) => n + d[k], 0);
  let streak = 0;
  for (let i = days.length - 1; i >= 0 && total(days[i]) > 0; i--) streak++;
  const summary = `${active.length} active day${active.length === 1 ? "" : "s"} in the last ${Math.round(days.length / 7)} weeks`;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        <span className="text-foreground">{summary}</span>: {sum("lessons")} lessons completed, {sum("quizzes")} quiz attempts and{" "}
        {sum("lab")} lab answers.
        {streak > 1 ? <> You&apos;re on a {streak}-day run.</> : null}
      </p>

      <div className="scrollbar-none overflow-x-auto pb-1">
        <div className="flex w-max gap-[3px]" role="img" aria-label={`${summary}. The table below lists each active day.`}>
          <div
            className="mr-1 grid grid-rows-7 gap-[3px] text-[9px] font-medium leading-3 text-muted/70 xl:text-[10px] xl:leading-4"
            aria-hidden="true"
          >
            {WEEKDAYS.map(([letter, name]) => (
              <span key={name} title={name} className="h-3 w-2.5 text-center xl:h-4">
                {letter}
              </span>
            ))}
          </div>
          {weeks.map((week, wi) => (
            <div key={wi} className="grid grid-rows-7 gap-[3px]" aria-hidden="true">
              {week.map((d, di) =>
                d ? (
                  <span
                    key={d.day}
                    title={describe(d)}
                    className={`size-3 rounded-[3px] xl:size-4 ${STEPS[level(total(d))]} ${
                      d === days[days.length - 1] ? "ring-1 ring-foreground/60 ring-offset-1 ring-offset-surface" : ""
                    }`}
                  />
                ) : (
                  <span key={`pad-${di}`} className="size-3 xl:size-4" />
                ),
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span className="flex items-center gap-1.5" aria-hidden="true">
          Less
          {STEPS.map((s) => (
            <span key={s} className={`size-3 rounded-[3px] ${s}`} />
          ))}
          More
        </span>
        <details className="group">
          <summary className="link cursor-pointer list-none">Show as a table</summary>
          <div className="mt-3 max-h-64 overflow-y-auto">
            {active.length === 0 ? (
              <p>No activity yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <caption className="sr-only">Your activity by day</caption>
                <thead className="text-muted">
                  <tr>
                    <th className="py-1 pr-4 font-normal">Day</th>
                    <th className="py-1 pr-4 font-normal">Lessons</th>
                    <th className="py-1 pr-4 font-normal">Quiz attempts</th>
                    <th className="py-1 font-normal">Lab answers</th>
                  </tr>
                </thead>
                <tbody className="text-foreground tabular-nums">
                  {[...active].reverse().map((d) => (
                    <tr key={d.day} className="border-t border-line">
                      <td className="py-1 pr-4">{fmt(d.day, { day: "numeric", month: "short", year: "numeric" })}</td>
                      <td className="py-1 pr-4">{d.lessons}</td>
                      <td className="py-1 pr-4">{d.quizzes}</td>
                      <td className="py-1">{d.lab}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </details>
      </div>
    </div>
  );
}
