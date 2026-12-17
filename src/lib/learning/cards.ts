import type { LessonCardData } from "@/components/lesson-card";
import type { CourseOutline } from "@/modules/learning";

/** Flattens a course outline (real data from the database) into lesson cards, in course order. */
export function lessonCards(course: NonNullable<CourseOutline>): LessonCardData[] {
  const all = course.modules.flatMap((m) => m.lessons.map((l) => ({ m, l })));
  const nextSlug = all.find(({ l }) => !l.completed)?.l.slug;
  return all.map(({ m, l }) => ({
    href: `/courses/${course.slug}/${l.slug}`,
    slug: l.slug,
    title: l.title,
    category: m.title,
    minutes: l.minutes,
    lab: l.lab,
    hasQuiz: l.has_quiz,
    completed: l.completed,
    next: l.slug === nextSlug,
  }));
}

/** Lessons to show under "Continue learning": the next unfinished lessons, starting with the first. */
export function continueCards(cards: LessonCardData[], count = 6): LessonCardData[] {
  const start = cards.findIndex((c) => !c.completed);
  return start < 0
    ? []
    : cards
        .slice(start)
        .filter((c) => !c.completed)
        .slice(0, count);
}

export const PATHWAY_LABELS: Record<string, string> = {
  network: "Network Engineering",
  systems: "Systems & Infrastructure",
  shared: "Shared foundations",
};

export const LEVEL_LABELS: Record<string, string> = {
  foundation: "Foundation",
  intermediate: "Intermediate",
  advanced: "Advanced",
};
