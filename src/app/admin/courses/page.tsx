import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/page";
import { requireAnyPermission } from "@/modules/identity";
import { AVAILABLE_COURSES, getAdminCourse, getAdminQuiz } from "@/modules/learning";
import { approveQuiz } from "@/modules/learning/actions";
import { StatusBadge } from "../knowledge/status-badge";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Courses" };

export default async function AdminCoursesPage() {
  const access = await requireAnyPermission(["courses.manage", "knowledge.approve"], "/admin/courses");
  const courses = await Promise.all(AVAILABLE_COURSES.map(async (slug) => ({ slug, data: await getAdminCourse(slug) })));
  const canApprove = access.can("knowledge.approve");

  return (
    <main id="main" className="flex flex-col gap-6 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
        <p className="text-muted">
          Course content lives in the repository. Importing sends new or changed lessons to the Knowledge Core review queue.
          A lesson goes live when its text is approved; its quiz goes live when the quiz is approved here.
        </p>
      </header>
      {courses.map(({ slug, data }) => (
        <Card key={slug}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">{data?.title ?? slug}</h2>
              <p className="text-sm text-muted">
                {data
                  ? `${data.lessons.filter((l) => l.live).length} of ${data.lessons.length} lessons live`
                  : "Not imported yet"}
              </p>
            </div>
            {access.can("courses.manage") && access.can("knowledge.submit") ? <ImportForm course={slug} /> : null}
          </div>
          {data && data.lessons.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="border-b border-line py-1.5 pr-3 text-left">Lesson</th>
                    <th className="border-b border-line py-1.5 pr-3 text-left">Text</th>
                    <th className="border-b border-line py-1.5 pr-3 text-left">Quiz</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lessons.map((l) => (
                    <tr key={l.id}>
                      <td className="border-b border-line py-2 pr-3 align-top">
                        <span className="block text-xs text-muted">{l.module}</span>
                        {l.title}
                      </td>
                      <td className="border-b border-line py-2 pr-3 align-top">
                        {l.latest_version ? (
                          <Link href={`/admin/knowledge/versions/${l.latest_version.id}`} className="inline-flex items-center gap-2 hover:underline">
                            <StatusBadge status={l.latest_version.status} />
                            <span className="text-muted">v{l.latest_version.version_number}</span>
                          </Link>
                        ) : (
                          "—"
                        )}
                        {l.live && l.latest_version?.status !== "approved" ? (
                          <span className="block text-xs text-muted">An earlier version is live</span>
                        ) : null}
                      </td>
                      <td className="border-b border-line py-2 pr-3 align-top">
                        {l.quiz_approved ? (
                          <span className="text-ok">✓ Approved ({l.questions})</span>
                        ) : l.questions > 0 ? (
                          canApprove ? (
                            <QuizReview lessonId={l.id} title={l.title} />
                          ) : (
                            <span className="text-muted">Awaiting approval ({l.questions})</span>
                          )
                        ) : (
                          <span className="text-muted">No quiz</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </Card>
      ))}
    </main>
  );
}

async function QuizReview({ lessonId, title }: { lessonId: string; title: string }) {
  const quiz = await getAdminQuiz(lessonId);
  return (
    <details>
      <summary className="cursor-pointer text-accent">Review {quiz.length} questions</summary>
      <ol className="mt-2 flex list-decimal flex-col gap-3 pl-5">
        {quiz.map((q) => (
          <li key={q.key}>
            <p className="font-medium">{q.prompt}</p>
            <ul className="pl-2">
              {q.choices.map((c, i) => (
                <li key={i} className={i === q.correct_index ? "font-medium text-ok" : "text-muted"}>
                  {i === q.correct_index ? "✓ " : "· "}
                  {c}
                </li>
              ))}
            </ul>
            <p className="text-muted">{q.explanation}</p>
          </li>
        ))}
      </ol>
      <form action={approveQuiz} className="mt-3">
        <input type="hidden" name="lessonId" value={lessonId} />
        <button type="submit" className="rounded-md bg-accent px-3 py-1.5 font-medium text-accent-contrast hover:opacity-90" aria-label={`Approve the quiz for ${title}`}>
          Approve quiz
        </button>
      </form>
    </details>
  );
}
