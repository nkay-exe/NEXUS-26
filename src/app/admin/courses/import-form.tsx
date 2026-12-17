"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import type { FormState } from "@/modules/identity/schemas";
import { importCourse } from "@/modules/learning/actions";

export function ImportForm({ course }: { course: string }) {
  const [state, action] = useActionState<FormState, FormData>(importCourse, {});
  return (
    <form action={action} className="flex flex-col items-end gap-2">
      <input type="hidden" name="course" value={course} />
      <SubmitButton pendingText="Importing…">Import from repository</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
