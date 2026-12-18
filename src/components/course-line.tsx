import Link from "next/link";
import type { CourseOutline } from "@/modules/learning";

/**
 * A course drawn as its own network line: every lesson is a station, in course order. Stations you
 * have completed are filled, the next one is lit, the rest are open. Each station links to its lesson.
 * Horizontal from md up, vertical on phones.
 */
export function CourseLine({ course }: { course: NonNullable<CourseOutline> }) {
  const lessons = course.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => l.completed).length;
  const nextIndex = lessons.findIndex((l) => !l.completed);
  // How far along the line the filled part reaches, centre of first station to centre of last.
  const reach = lessons.length < 2 ? 0 : Math.max(0, (nextIndex < 0 ? lessons.length - 1 : nextIndex) / (lessons.length - 1));

  return (
    <div className="relative">
      <div aria-hidden="true" className="absolute top-[11px] hidden h-[3px] rounded-full bg-line-strong md:block" style={{ left: `${50 / lessons.length}%`, right: `${50 / lessons.length}%` }}>
        <div className="h-full rounded-full bg-gradient-to-r from-magenta via-accent to-blue" style={{ width: `${reach * 100}%` }} />
      </div>
      <div aria-hidden="true" className="absolute top-3 bottom-3 left-[11px] w-[3px] rounded-full bg-line-strong md:hidden">
        <div className="w-full rounded-full bg-gradient-to-b from-magenta via-accent to-blue" style={{ height: `${reach * 100}%` }} />
      </div>
      <ol
        className="relative grid gap-4 md:gap-0"
        style={{ gridTemplateColumns: `repeat(${lessons.length}, minmax(0, 1fr))` }}
        aria-label={`${course.title}: ${done} of ${lessons.length} lessons completed`}
      >
        {lessons.map((l, i) => {
          const state = l.completed ? "done" : i === nextIndex ? "next" : "open";
          return (
            <li key={l.slug} className="col-span-full md:col-span-1">
              <Link
                href={`/courses/${course.slug}/${l.slug}`}
                className="group flex items-center gap-4 rounded-lg md:flex-col md:gap-2.5 md:px-1"
              >
                <span
                  className={`grid size-[25px] shrink-0 place-items-center rounded-full border-[3px] bg-background transition-colors ${
                    state === "done"
                      ? "border-accent-strong bg-accent-strong"
                      : state === "next"
                        ? "border-magenta shadow-[0_0_0_5px_rgb(226_123_255/0.18)]"
                        : "border-control group-hover:border-foreground/60"
                  }`}
                >
                  {state === "next" ? <span className="size-2 rounded-full bg-foreground" /> : null}
                </span>
                <span className="flex flex-col md:items-center md:text-center">
                  <span
                    className={`text-sm leading-snug text-balance md:line-clamp-2 group-hover:text-foreground ${state === "open" ? "text-muted" : "font-medium"}`}
                  >
                    {l.title}
                  </span>
                  <span className="text-xs text-muted">
                    {state === "done" ? "Done" : state === "next" ? "Up next" : `${l.minutes} min`}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
