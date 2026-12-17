import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { Card } from "@/components/page";
import { requirePermission } from "@/modules/identity";
import { getLesson } from "@/modules/learning";
import { completeLesson } from "@/modules/learning/actions";
import { Quiz } from "./quiz";

export const metadata: Metadata = { title: "Lesson" };

export default async function LessonPage({ params }: { params: Promise<{ course: string; lesson: string }> }) {
  const { course, lesson: slug } = await params;
  await requirePermission("courses.learn", `/courses/${course}/${slug}`);
  const lesson = await getLesson(course, slug);
  if (!lesson) notFound();
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10 sm:py-14">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href={`/courses/${course}`} className="hover:text-foreground">
          ← Course outline
        </Link>
      </nav>
      <header className="flex flex-col gap-3 border-b border-line pb-6">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{lesson.title}</h1>
        <p className="text-sm text-muted">
          {lesson.minutes} min read{lesson.completed ? " · ✓ Completed" : ""}
        </p>
      </header>

      <article>
        <Markdown>{lesson.text}</Markdown>
      </article>

      {lesson.lab === "subnetting" ? (
        <Card className="border-accent/30">
          <h2 className="font-semibold">Practise in the subnetting lab</h2>
          <p className="text-muted">Unlimited generated questions with worked explanations, plus a calculator.</p>
          <Link href="/labs/subnetting" className="btn btn-ghost self-start">
            Open the subnetting lab
          </Link>
        </Card>
      ) : null}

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

      <nav aria-label="Lessons" className="grid gap-3 border-t border-line pt-6 text-sm sm:grid-cols-2">
        {lesson.previous ? (
          <Link
            href={`/courses/${course}/${lesson.previous.slug}`}
            className="panel flex flex-col gap-0.5 px-4 py-3 transition-colors hover:border-line-strong"
          >
            <span className="text-xs text-muted">Previous</span>
            <span className="font-medium">← {lesson.previous.title}</span>
          </Link>
        ) : (
          <span className="hidden sm:block" />
        )}
        {lesson.next ? (
          <Link
            href={`/courses/${course}/${lesson.next.slug}`}
            className="panel flex flex-col gap-0.5 px-4 py-3 text-right transition-colors hover:border-line-strong sm:col-start-2"
          >
            <span className="text-xs text-muted">Next</span>
            <span className="font-medium">{lesson.next.title} →</span>
          </Link>
        ) : null}
      </nav>
    </main>
  );
}
