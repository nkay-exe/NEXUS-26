import { Clock, FlaskConical, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActivityMap } from "@/components/activity-map";
import { CourseLine } from "@/components/course-line";
import { CoverArt } from "@/components/cover-art";
import { MarginNote } from "@/components/margin-note";
import { Page } from "@/components/page";
import { lessonCards } from "@/lib/learning/cards";
import { requireUser } from "@/modules/identity";
import { type Activity, getCourse, getMyActivity, listCourses } from "@/modules/learning";

export const metadata: Metadata = { title: "Dashboard" };

const when = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });

/** Activity is a nice-to-have: if it can't be loaded, the rest of the dashboard still renders. */
async function activityOrNull(): Promise<Activity | null> {
  try {
    return await getMyActivity(182);
  } catch {
    return null;
  }
}

export default async function DashboardPage() {
  const access = await requireUser("/dashboard");
  const learner = access.can("courses.learn");
  const courses = learner ? (await listCourses()).filter((c) => c.lessons > 0) : [];
  const [outlines, activity] = await Promise.all([
    Promise.all(courses.map((c) => getCourse(c.slug))),
    learner ? activityOrNull() : Promise.resolve(null),
  ]);
  const published = outlines.filter((o): o is NonNullable<typeof o> => !!o);

  // The learner's next lesson: the first unfinished lesson of the first course that has one.
  const next = published
    .map((o) => ({ course: o, card: lessonCards(o).find((c) => !c.completed) }))
    .find((x) => x.card);

  return (
    <Page width="wide" title={`Welcome, ${access.display_name ?? "learner"}`} intro="Pick up where you left off.">
      {access.needsMfa ? (
        <p role="status" className="flex items-start gap-3 rounded-lg border border-signal/40 bg-signal/10 px-4 py-3 text-sm">
          <span className="led mt-1.5 text-signal" aria-hidden="true" />
          <span>
            Your account has staff rights. They switch on after{" "}
            <Link href="/auth/mfa?next=/dashboard" className="link">
              two-step verification
            </Link>
            .
          </span>
        </p>
      ) : null}

      {!learner ? null : published.length === 0 ? (
        <section className="panel flex flex-col gap-2 p-6">
          <h2 className="text-lg font-semibold">Your learning</h2>
          <p className="text-muted">No courses are published yet. They appear here once their lessons are approved.</p>
        </section>
      ) : (
        <>
          {/* Up next: the one thing to do now. */}
          {next?.card ? (
            <section aria-labelledby="up-next" className="panel grid overflow-hidden md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div className="relative aspect-[16/9] border-b border-line md:aspect-auto md:border-r md:border-b-0">
                <CoverArt topic={next.card.slug} className="absolute inset-0 size-full" />
              </div>
              <div className="flex flex-col gap-3 p-6 sm:p-8">
                <p className="text-sm font-medium text-accent-strong">Up next in {next.course.title}</p>
                <h2 id="up-next" className="text-3xl leading-tight font-semibold sm:text-4xl">
                  {next.card.title}
                </h2>
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                  <span>{next.card.category}</span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="size-4" aria-hidden="true" /> {next.card.minutes} min
                  </span>
                  {next.card.hasQuiz ? (
                    <span className="flex items-center gap-1.5">
                      <ListChecks className="size-4" aria-hidden="true" /> Quiz
                    </span>
                  ) : null}
                  {next.card.lab ? (
                    <span className="flex items-center gap-1.5">
                      <FlaskConical className="size-4" aria-hidden="true" /> Lab
                    </span>
                  ) : null}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <Link href={next.card.href} className="btn btn-primary btn-lg">
                    Continue learning
                  </Link>
                  <MarginNote arrow="left" arrowFirst>
                    about {next.card.minutes} minutes
                  </MarginNote>
                </div>
              </div>
            </section>
          ) : (
            <section className="panel flex flex-col gap-2 p-6">
              <h2 className="text-lg font-semibold">Every published lesson is done</h2>
              <p className="text-muted">Revisit any lesson below, or keep your subnetting sharp in the lab.</p>
            </section>
          )}

          {/* Each course as its own line. */}
          {published.map((o) => {
            const summary = courses.find((c) => c.slug === o.slug);
            return (
              <section key={o.slug} aria-labelledby={`line-${o.slug}`} className="flex flex-col gap-5 pt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <h2 id={`line-${o.slug}`} className="text-2xl font-semibold">
                    <Link href={`/courses/${o.slug}`} className="hover:text-accent-strong">
                      {o.title}
                    </Link>
                  </h2>
                  {summary ? (
                    <p className="text-sm text-muted">
                      {summary.completed} of {summary.lessons} lessons completed
                    </p>
                  ) : null}
                </div>
                <CourseLine course={o} />
              </section>
            );
          })}

          <div className="grid grid-cols-1 items-start gap-6 pt-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            {activity ? (
              <section aria-labelledby="activity" className="panel flex min-w-0 flex-col gap-4 p-6">
                <h2 id="activity" className="text-lg font-semibold">
                  Your activity
                </h2>
                <ActivityMap days={activity.days} />
              </section>
            ) : null}
            <div className="flex flex-col gap-6">
              {activity && activity.recent.length > 0 ? (
                <section aria-labelledby="recent" className="flex flex-col gap-3">
                  <h2 id="recent" className="text-lg font-semibold">
                    Recently completed
                  </h2>
                  <ul className="flex flex-col divide-y divide-line">
                    {activity.recent.map((r) => (
                      <li key={`${r.course}/${r.lesson}`}>
                        <Link
                          href={`/courses/${r.course}/${r.lesson}`}
                          className="flex items-baseline justify-between gap-4 py-2.5 hover:text-accent-strong"
                        >
                          <span className="flex flex-col">
                            <span className="font-medium">{r.title}</span>
                            <span className="text-xs text-muted">{r.module}</span>
                          </span>
                          <span className="shrink-0 text-xs text-muted">{when(r.completed_at)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              <section aria-labelledby="labs" className="flex flex-col gap-2 border-t border-line pt-5">
                <h2 id="labs" className="text-lg font-semibold">
                  Subnetting lab
                </h2>
                <p className="text-sm text-muted">Fresh questions every time, with worked answers and a calculator that shows every bit.</p>
                <Link href="/labs/subnetting" className="btn btn-ghost mt-1 self-start">
                  Open the lab
                </Link>
              </section>
            </div>
          </div>
        </>
      )}
    </Page>
  );
}
