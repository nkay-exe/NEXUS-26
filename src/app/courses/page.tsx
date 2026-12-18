import type { Metadata } from "next";
import Link from "next/link";
import { Carousel, CarouselItem } from "@/components/carousel";
import { LessonCard } from "@/components/lesson-card";
import { Page } from "@/components/page";
import { ProgressBar } from "@/components/progress";
import { LEVEL_LABELS, PATHWAY_LABELS, lessonCards } from "@/lib/learning/cards";
import { requirePermission } from "@/modules/identity";
import { getCourse, listCourses } from "@/modules/learning";

export const metadata: Metadata = { title: "Courses" };

export default async function CoursesPage() {
  await requirePermission("courses.learn", "/courses");
  const visible = (await listCourses()).filter((c) => c.lessons > 0);
  const outlines = await Promise.all(visible.map((c) => getCourse(c.slug)));
  return (
    <Page width="wide" title="Courses" intro="Every lesson is reviewed and approved before it appears here.">
      {visible.length === 0 ? (
        <section className="panel p-6">
          <p className="text-muted">No courses are published yet. Lessons appear once they have been reviewed and approved.</p>
        </section>
      ) : (
        visible.map((c, i) => {
          const outline = outlines[i];
          const cards = outline ? lessonCards(outline) : [];
          const next = cards.find((x) => !x.completed);
          return (
            <section key={c.slug} aria-labelledby={`course-${c.slug}`} className="flex flex-col gap-8 border-t border-line pt-8 first:border-t-0 first:pt-2">
              <div className="grid items-end gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-muted">
                    {PATHWAY_LABELS[c.pathway] ?? c.pathway}, {(LEVEL_LABELS[c.level] ?? c.level).toLowerCase()} level
                  </p>
                  <h2 id={`course-${c.slug}`} className="text-4xl leading-tight font-semibold sm:text-5xl">
                    <Link href={`/courses/${c.slug}`} className="hover:text-accent-strong">
                      {c.title}
                    </Link>
                  </h2>
                  <p className="max-w-[60ch] text-muted">{c.summary}</p>
                </div>
                <div className="flex flex-col gap-4">
                  <ProgressBar value={c.completed} total={c.lessons} label="Lessons completed" />
                  {next ? (
                    <Link href={next.href} className="btn btn-primary self-start">
                      {c.completed === 0 ? "Start with " : "Continue with "}
                      {next.title}
                    </Link>
                  ) : null}
                </div>
              </div>
              {cards.length > 0 ? (
                <Carousel title="Lessons">
                  {cards.map((card) => (
                    <CarouselItem key={card.slug}>
                      <LessonCard lesson={card} />
                    </CarouselItem>
                  ))}
                </Carousel>
              ) : null}
            </section>
          );
        })
      )}
    </Page>
  );
}
