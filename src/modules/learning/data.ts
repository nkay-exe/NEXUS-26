import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { STATUSES } from "@/modules/knowledge/schemas";

async function rpc<T>(fn: string, args: Record<string, unknown>, schema: z.ZodType<T>): Promise<T> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(`${fn} failed: ${error.message}`);
  return schema.parse(data);
}

const courseSummary = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  pathway: z.string(),
  level: z.string(),
  lessons: z.number(),
  completed: z.number(),
});
export type CourseSummary = z.infer<typeof courseSummary>;

const courseOutline = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  pathway: z.string(),
  level: z.string(),
  modules: z.array(
    z.object({
      slug: z.string(),
      title: z.string(),
      lessons: z.array(
        z.object({
          slug: z.string(),
          title: z.string(),
          minutes: z.number(),
          lab: z.string().nullable(),
          has_quiz: z.boolean(),
          completed: z.boolean(),
        }),
      ),
    }),
  ),
});
export type CourseOutline = z.infer<typeof courseOutline>;

const link = z.object({ slug: z.string(), title: z.string() }).nullable();

const lessonDetail = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  minutes: z.number(),
  lab: z.string().nullable(),
  text: z.string(),
  completed: z.boolean(),
  previous: link,
  next: link,
  quiz: z.array(z.object({ key: z.string(), prompt: z.string(), choices: z.array(z.string()) })).nullable(),
  best_score: z.object({ score: z.number(), total: z.number() }).nullable(),
});
export type LessonDetail = z.infer<typeof lessonDetail>;

export const quizResult = z.object({
  score: z.number(),
  total: z.number(),
  passed: z.boolean(),
  results: z.array(
    z.object({
      key: z.string(),
      given: z.number().nullable(),
      correct_index: z.number(),
      correct: z.boolean(),
      explanation: z.string(),
    }),
  ),
});
export type QuizResult = z.infer<typeof quizResult>;

const labStats = z.array(z.object({ kind: z.string(), attempts: z.number(), correct: z.number() }));
export type LabStats = z.infer<typeof labStats>;

const adminCourse = z
  .object({
    slug: z.string(),
    title: z.string(),
    lessons: z.array(
      z.object({
        id: z.uuid(),
        module: z.string(),
        slug: z.string(),
        title: z.string(),
        document_id: z.uuid(),
        live: z.boolean(),
        latest_version: z
          .object({ id: z.uuid(), status: z.enum(STATUSES), content_hash: z.string(), version_number: z.number() })
          .nullable(),
        questions: z.number(),
        quiz_approved: z.boolean(),
      }),
    ),
  })
  .nullable();
export type AdminCourse = z.infer<typeof adminCourse>;

const adminQuiz = z.array(
  z.object({
    key: z.string(),
    prompt: z.string(),
    choices: z.array(z.string()),
    correct_index: z.number(),
    explanation: z.string(),
  }),
);
export type AdminQuiz = z.infer<typeof adminQuiz>;

const activity = z.object({
  days: z.array(z.object({ day: z.string(), lessons: z.number(), quizzes: z.number(), lab: z.number() })),
  recent: z.array(
    z.object({
      course: z.string(),
      course_title: z.string(),
      module: z.string(),
      lesson: z.string(),
      title: z.string(),
      minutes: z.number(),
      completed_at: z.string(),
    }),
  ),
});
export type Activity = z.infer<typeof activity>;

export const listCourses = () => rpc("learning_list_courses", {}, z.array(courseSummary));
export const getCourse = (slug: string) => rpc("learning_get_course", { p_slug: slug }, courseOutline.nullable());
export const getLesson = (course: string, lesson: string) =>
  rpc("learning_get_lesson", { p_course: course, p_lesson: lesson }, lessonDetail.nullable());
export const getLabStats = (lab: string) => rpc("learning_lab_stats", { p_lab: lab }, labStats);
export const getAdminCourse = (slug: string) => rpc("learning_admin_course", { p_slug: slug }, adminCourse);
export const getAdminQuiz = (lesson: string) => rpc("learning_admin_quiz", { p_lesson: lesson }, adminQuiz);
export const getMyActivity = (days = 84) => rpc("learning_my_activity", { p_days: days }, activity);
