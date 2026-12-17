import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page } from "@/components/page";
import { ProgressBar } from "@/components/progress";
import { requirePermission } from "@/modules/identity";
import { listCourses } from "@/modules/learning";

export const metadata: Metadata = { title: "Courses" };

export default async function CoursesPage() {
  await requirePermission("courses.learn", "/courses");
  const courses = await listCourses();
  const visible = courses.filter((c) => c.lessons > 0);
  return (
    <Page title="Courses" intro="Every lesson is reviewed and approved before it appears here.">
      {visible.length === 0 ? (
        <Card>
          <p className="text-muted">No courses are published yet. Lessons appear once they have been reviewed and approved.</p>
        </Card>
      ) : (
        visible.map((c) => (
          <Card key={c.slug}>
            <div className="flex flex-col gap-1">
              <p className="flex flex-wrap gap-2">
                <span className="chip text-accent">{c.pathway}</span>
                <span className="chip">{c.level}</span>
              </p>
              <h2 className="mt-1 text-xl font-semibold">
                <Link href={`/courses/${c.slug}`} className="hover:text-accent-strong">
                  {c.title}
                </Link>
              </h2>
              <p className="text-muted">{c.summary}</p>
            </div>
            <ProgressBar value={c.completed} total={c.lessons} label="Lessons completed" />
          </Card>
        ))
      )}
    </Page>
  );
}
