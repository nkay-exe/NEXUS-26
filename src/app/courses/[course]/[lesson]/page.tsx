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
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href={`/courses/${course}`} className="hover:underline">
          ← Course outline
        </Link>
      </nav>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{lesson.title}</h1>
        <p className="text-sm text-muted">
          {lesson.minutes} min read{lesson.completed ? " · ✓ Completed" : ""}
        </p>
      </header>

      <article>
        <Markdown>{lesson.text}</Markdown>
      </article>

      {lesson.lab === "subnetting" ? (
        <Card>
          <h2 className="font-semibold">Practise in the subnetting lab</h2>
          <p className="text-muted">Unlimited generated questions with worked explanations, plus a calculator.</p>
          <Link href="/labs/subnetting" className="self-start text-accent underline">
            Open the subnetting lab
          </Link>
        </Card>
      ) : null}

      {lesson.quiz ? (
        <Quiz lessonId={lesson.id} questions={lesson.quiz} best={lesson.best_score} completed={lesson.completed} />
      ) : lesson.completed ? null : (
        <form action={completeLesson}>
          <input type="hidden" name="lessonId" value={lesson.id} />
          <button type="submit" className="rounded-md bg-accent px-4 py-2 font-medium text-accent-contrast hover:opacity-90">
            Mark as complete
          </button>
        </form>
      )}

      <nav aria-label="Lessons" className="flex justify-between gap-4 border-t border-line pt-4 text-sm">
        {lesson.previous ? (
          <Link href={`/courses/${course}/${lesson.previous.slug}`} className="hover:underline">
            ← {lesson.previous.title}
          </Link>
        ) : (
          <span />
        )}
        {lesson.next ? (
          <Link href={`/courses/${course}/${lesson.next.slug}`} className="text-right hover:underline">
            {lesson.next.title} →
          </Link>
        ) : null}
      </nav>
    </main>
  );
}
