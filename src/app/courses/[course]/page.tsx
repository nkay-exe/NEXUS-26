import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Page } from "@/components/page";
import { ProgressBar } from "@/components/progress";
import { requirePermission } from "@/modules/identity";
import { getCourse } from "@/modules/learning";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({ params }: { params: Promise<{ course: string }> }) {
  const { course: slug } = await params;
  await requirePermission("courses.learn", `/courses/${slug}`);
  const course = await getCourse(slug);
  if (!course) notFound();
  const lessons = course.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => l.completed).length;
  const nextLesson = lessons.find((l) => !l.completed);
  return (
    <Page title={course.title} intro={course.summary}>
      <Card>
        <ProgressBar value={done} total={lessons.length} label="Your progress" />
        {nextLesson ? (
          <Link href={`/courses/${slug}/${nextLesson.slug}`} className="btn btn-primary self-start">
            {done === 0 ? "Start the course" : `Continue: ${nextLesson.title}`}
          </Link>
        ) : lessons.length > 0 ? (
          <p className="flex items-center gap-2 font-medium text-ok">
            <span className="led" aria-hidden="true" />
            Course complete. Well done.
          </p>
        ) : null}
      </Card>
      {course.modules
        .filter((m) => m.lessons.length > 0)
        .map((m, i) => (
          <section key={m.slug} className="flex flex-col gap-3">
            <h2 className="flex items-baseline gap-3 font-semibold">
              <span className="font-mono text-sm text-accent">Module {i + 1}</span>
              {m.title}
            </h2>
            <ol className="panel flex flex-col divide-y divide-line overflow-hidden">
              {m.lessons.map((l) => {
                const isNext = nextLesson?.slug === l.slug;
                return (
                  <li key={l.slug} className="relative flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-surface-2">
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`led ${l.completed ? "text-ok" : isNext ? "text-accent" : "text-line-strong shadow-none"}`}
                      />
                      <Link
                        href={`/courses/${slug}/${l.slug}`}
                        className="font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
                      >
                        {l.title}
                      </Link>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-sm text-muted">
                      {l.lab ? <span className="chip">Lab</span> : null}
                      {l.has_quiz ? <span className="chip">Quiz</span> : null}
                      <span className="font-mono text-xs">{l.minutes} min</span>
                      {l.completed ? (
                        <span className="font-medium text-ok" aria-label="Completed">
                          ✓ Done
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
    </Page>
  );
}
