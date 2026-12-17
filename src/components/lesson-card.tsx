import { CircleCheck, Clock, FlaskConical, ListChecks } from "lucide-react";
import Link from "next/link";
import { CoverArt } from "./cover-art";

export type LessonCardData = {
  href: string;
  slug: string;
  title: string;
  category: string;
  minutes: number;
  lab: string | null;
  hasQuiz: boolean;
  completed: boolean;
  /** "Up next" marks the learner's next lesson. */
  next?: boolean;
};

/** A lesson as a card: generated cover, module as the category, duration, quiz/lab and completion. */
export function LessonCard({ lesson, className = "" }: { lesson: LessonCardData; className?: string }) {
  return (
    <article className={`panel lift group relative flex h-full flex-col overflow-hidden ${className}`}>
      <div className="relative aspect-[16/9] overflow-hidden border-b border-line">
        <CoverArt
          topic={lesson.slug}
          className="size-full"
        />
        {lesson.completed ? (
          <span className="glass absolute top-3 left-3 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-ok">
            <CircleCheck className="size-3.5" aria-hidden="true" /> Completed
          </span>
        ) : lesson.next ? (
          <span className="glass absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs text-accent-strong">
            Up next
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs text-muted">{lesson.category}</p>
        <h3 className="leading-snug font-medium">
          <Link
            href={lesson.href}
            className="after:absolute after:inset-0 after:rounded-[var(--radius)] after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent-strong"
          >
            {lesson.title}
          </Link>
        </h3>
        <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted">
          <span className="flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden="true" /> {lesson.minutes} min
          </span>
          {lesson.hasQuiz ? (
            <span className="flex items-center gap-1">
              <ListChecks className="size-3.5" aria-hidden="true" /> Quiz
            </span>
          ) : null}
          {lesson.lab ? (
            <span className="flex items-center gap-1">
              <FlaskConical className="size-3.5" aria-hidden="true" /> Lab
            </span>
          ) : null}
        </p>
      </div>
    </article>
  );
}
