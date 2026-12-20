import { ArrowLeft, ArrowRight, Clock, FlaskConical, House, Play } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CoverArt } from "@/components/cover-art";
import { LessonDiagram } from "@/components/diagrams";
import { Markdown } from "@/components/markdown";
import { SectionNav } from "@/components/section-nav";
import { lessonSections } from "@/lib/learning/slug";
import { lessonMeta } from "@/lib/learning/meta";
import { requirePermission } from "@/modules/identity";
import { getCourse, getLesson } from "@/modules/learning";
import { completeLesson } from "@/modules/learning/actions";
import { Quiz } from "./quiz";

export const metadata: Metadata = { title: "Lesson" };

/**
 * Per-lesson presentation details (subtitle, diagram, simulator) written in the lesson's own Markdown.
 * Read by lessonMeta() from the ```lesson block; without one the page falls back to the lesson's
 * cover art, its lab and no subtitle.
 */

export default async function LessonPage({ params }: { params: Promise<{ course: string; lesson: string }> }) {
  const { course, lesson: slug } = await params;
  await requirePermission("courses.learn", `/courses/${course}/${slug}`);
  const [lesson, outline] = await Promise.all([getLesson(course, slug), getCourse(course)]);
  if (!lesson) notFound();

  const meta = lessonMeta(lesson.text);
  const sections = lessonSections(lesson.text);
  const moduleIndex = outline?.modules.findIndex((m) => m.lessons.some((l) => l.slug === slug)) ?? -1;
  const mod = moduleIndex >= 0 ? outline?.modules[moduleIndex] : undefined;
  const all = outline?.modules.flatMap((m) => m.lessons) ?? [];
  const position = all.findIndex((l) => l.slug === slug);
  const hasSteps = /^```steps\s*$/m.test(lesson.text);

  const sectionList = sections.length > 0 ? <SectionNav sections={sections} /> : null;

  return (
    <div className="mx-auto w-full max-w-7xl px-5 lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-10">
      {/* Left rail: back to the course, and this lesson's sections. */}
      <aside className="sticky top-24 hidden max-h-[calc(100vh-7rem)] self-start overflow-y-auto py-12 lg:block" aria-label="Lesson navigation">
        <nav aria-label="Course" className="flex flex-col gap-1 border-b border-line pb-4">
          <Link
            href={`/courses/${course}`}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-[0.9375rem] text-muted transition-colors hover:bg-white/[0.04] hover:text-foreground"
          >
            <House className="size-4" aria-hidden="true" /> Course home
          </Link>
        </nav>
        {sectionList ? (
          <nav aria-label="Sections in this lesson" className="pt-4">
            {sectionList}
          </nav>
        ) : null}
        {position >= 0 ? (
          <p className="mt-6 px-3 text-sm text-muted">
            Lesson {position + 1} of {all.length} in {outline?.title}
          </p>
        ) : null}
      </aside>

      <main id="main" className="flex min-w-0 flex-col gap-8 py-10 sm:py-12">
        <nav aria-label="Breadcrumb" className="text-sm text-muted lg:hidden">
          <Link href={`/courses/${course}`} className="inline-flex items-center gap-2 hover:text-foreground">
            <House className="size-4" aria-hidden="true" /> Course home
          </Link>
        </nav>

        <header className="flex flex-col gap-3 border-b border-line pb-7">
          {mod ? (
            <p className="text-sm font-medium text-accent-strong">
              Module {moduleIndex + 1}: {mod.title}
            </p>
          ) : null}
          <h1 className="text-4xl leading-[1.05] font-semibold sm:text-5xl lg:text-6xl">{lesson.title}</h1>
          {meta?.subtitle ? <p className="max-w-[60ch] text-xl text-muted">{meta.subtitle}</p> : null}
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-muted">
            <span className="flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden="true" /> {lesson.minutes} min read
            </span>
            {lesson.completed ? (
              <span className="flex items-center gap-1.5 text-ok">
                ✓ Completed
              </span>
            ) : null}
          </p>
        </header>

        {sectionList ? (
          <details className="panel px-4 py-3 lg:hidden">
            <summary className="cursor-pointer text-sm font-medium">Sections in this lesson</summary>
            <nav aria-label="Sections in this lesson" className="mt-2">
              {sectionList}
            </nav>
          </details>
        ) : null}

        <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] xl:gap-12">
          {/* Right column: the lesson's diagram and how to try it. First on narrow screens. */}
          <aside className="flex flex-col gap-5 xl:sticky xl:top-24 xl:order-last xl:self-start" aria-label="Diagram and practice">
            <div className="panel relative aspect-[16/10] overflow-hidden xl:aspect-[4/3]">
              {meta?.diagram ? (
                <LessonDiagram id={meta.diagram} className="absolute inset-0 size-full p-3" />
              ) : (
                <CoverArt topic={lesson.slug} className="absolute inset-0 size-full" />
              )}
            </div>
            <div className="flex flex-col items-center gap-3">
              {meta?.simulator ? (
                <a href={`#sim-${meta.simulator}`} className="btn btn-lg w-full max-w-xs bg-accent/20 text-foreground ring-1 ring-accent/45 ring-inset hover:bg-accent/30">
                  <Play className="size-4" aria-hidden="true" /> {meta.simulatorLabel ?? "Try the simulator"}
                </a>
              ) : lesson.lab ? (
                <Link href={`/labs/${lesson.lab}`} className="btn btn-lg w-full max-w-xs bg-accent/20 text-foreground ring-1 ring-accent/45 ring-inset hover:bg-accent/30">
                  <FlaskConical className="size-4" aria-hidden="true" /> {labTitle(lesson.lab)}
                </Link>
              ) : null}
              {hasSteps ? (
                <a href="#steps-1" className="link text-sm">
                  Walk through it step by step
                </a>
              ) : null}
            </div>
          </aside>

          <div className="flex min-w-0 flex-col gap-10">
            <article className="max-w-[44rem] [&_.lesson]:text-[1.1875rem] [&_.lesson]:leading-[1.75] [&_.lesson_h2]:text-[2rem] [&_.lesson_h3]:text-xl [&_.lesson_table]:text-base [&_.lesson_pre]:text-[0.95rem]">
              <Markdown>{lesson.text}</Markdown>
            </article>

            {lesson.quiz ? (
              <Quiz lessonId={lesson.id} questions={lesson.quiz} best={lesson.best_score} completed={lesson.completed} />
            ) : lesson.completed ? null : (
              <form action={completeLesson}>
                <input type="hidden" name="lessonId" value={lesson.id} />
                <button type="submit" className="btn btn-primary">
                  Mark as complete
                </button>
              </form>
            )}
          </div>
        </div>

        <nav aria-label="Lessons" className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-base">
          {lesson.previous ? (
            <Link href={`/courses/${course}/${lesson.previous.slug}`} className="group flex items-center gap-3 text-muted hover:text-foreground">
              <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
              <span className="flex flex-col">
                <span className="text-sm">Previous lesson</span>
                <span className="font-medium text-foreground">{lesson.previous.title}</span>
              </span>
            </Link>
          ) : (
            <span />
          )}
          {lesson.next ? (
            <Link
              href={`/courses/${course}/${lesson.next.slug}`}
              className="group ml-auto flex items-center gap-3 text-right text-muted hover:text-foreground"
            >
              <span className="flex flex-col">
                <span className="text-sm text-accent-strong">Next lesson</span>
                <span className="font-medium text-foreground">{lesson.next.title}</span>
              </span>
              <ArrowRight className="size-4 text-accent-strong transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          ) : null}
        </nav>
      </main>
    </div>
  );
}

/** Button text for a lesson's lab. Labs without a title here fall back to their slug. */
const LAB_TITLES: Record<string, string> = {
  subnetting: "Open the subnetting lab",
  "first-network": "Build your first network",
  "mac-learning": "Watch a switch learn",
  "default-gateway": "Cross a router with a default gateway",
  "static-routes": "Route across three routers",
  "traceroute-loop": "Find a routing loop with traceroute",
  "dns-lookup": "Reach servers by name with DNS",
};

function labTitle(slug: string): string {
  return LAB_TITLES[slug] ?? `Open the ${slug} lab`;
}
