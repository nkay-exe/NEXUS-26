import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

/** Course content lives in the repository under content/courses/<slug>/ and is imported through the Knowledge Core. */
// Traced explicitly through outputFileTracingIncludes in next.config.ts, so the bundler is told not to trace these reads.
export const CONTENT_ROOT = join(/*turbopackIgnore: true*/ process.cwd(), "content", "courses");

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

const question = z
  .object({
    key: z.string().regex(/^[a-z0-9-]{1,60}$/),
    prompt: z.string().min(5).max(1000),
    choices: z.array(z.string().min(1)).min(2).max(6),
    correct_index: z.number().int().min(0),
    explanation: z.string().min(5).max(2000),
  })
  .refine((q) => q.correct_index < q.choices.length, "correct_index is out of range");

export const courseManifest = z.object({
  slug,
  title: z.string().min(2).max(200),
  summary: z.string().max(2000),
  pathway: z.enum(["network", "systems", "shared"]),
  level: z.enum(["foundation", "intermediate", "advanced"]),
  position: z.number().int(),
  source: z.object({ name: z.string().min(2), publisher: z.string().min(2), licence_notes: z.string() }),
  modules: z.array(
    z.object({
      slug,
      title: z.string().min(2).max(200),
      lessons: z.array(
        z.object({
          slug,
          title: z.string().min(2).max(200),
          minutes: z.number().int().min(1).max(240),
          lab: z.enum(["subnetting", "first-network", "mac-learning", "default-gateway", "static-routes", "traceroute-loop", "dns-lookup"]).optional(),
          file: z.string().regex(/^lessons\/[a-z0-9-]+\.md$/),
          topic: z.string().min(2).max(120),
          quiz: z.array(question),
        }),
      ),
    }),
  ),
});
export type CourseManifest = z.infer<typeof courseManifest>;

export const AVAILABLE_COURSES = ["network-fundamentals"] as const;

export async function loadCourse(courseSlug: string, root = CONTENT_ROOT) {
  if (!(AVAILABLE_COURSES as readonly string[]).includes(courseSlug)) throw new Error("unknown course");
  const dir = join(/*turbopackIgnore: true*/ root, courseSlug);
  const manifest = courseManifest.parse(JSON.parse(await readFile(/*turbopackIgnore: true*/ join(dir, "course.json"), "utf8")));
  const texts = new Map<string, string>();
  for (const m of manifest.modules) {
    for (const l of m.lessons) texts.set(l.slug, await readFile(/*turbopackIgnore: true*/ join(dir, l.file), "utf8"));
  }
  return { manifest, texts };
}
