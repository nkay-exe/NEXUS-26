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
          <Link
            href={`/courses/${slug}/${nextLesson.slug}`}
            className="self-start rounded-md bg-accent px-4 py-2 font-medium text-accent-contrast hover:opacity-90"
          >
            {done === 0 ? "Start the course" : `Continue: ${nextLesson.title}`}
          </Link>
        ) : lessons.length > 0 ? (
          <p className="font-medium text-ok">Course complete. Well done.</p>
        ) : null}
      </Card>
      {course.modules
        .filter((m) => m.lessons.length > 0)
        .map((m, i) => (
          <section key={m.slug} className="flex flex-col gap-2">
            <h2 className="font-semibold">
              Module {i + 1}: {m.title}
            </h2>
            <ol className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
              {m.lessons.map((l) => (
                <li key={l.slug} className="flex items-center justify-between gap-4 px-4 py-3">
                  <Link href={`/courses/${slug}/${l.slug}`} className="font-medium hover:underline">
                    {l.title}
                  </Link>
                  <span className="flex shrink-0 items-center gap-3 text-sm text-muted">
                    {l.lab ? <span>Lab</span> : null}
                    {l.has_quiz ? <span>Quiz</span> : null}
                    <span>{l.minutes} min</span>
                    {l.completed ? (
                      <span className="font-medium text-ok" aria-label="Completed">
                        ✓ Done
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ))}
    </Page>
  );
}
