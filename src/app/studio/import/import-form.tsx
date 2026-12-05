"use client";

import { useActionState } from "react";
import { importCourseAction, type ActionState } from "@/app/actions/studio";
import { Alert, Card, Field, btn, inputCls } from "@/components/ui";

export function ImportForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(importCourseAction, undefined);
  return (
    <form action={action} className="max-w-2xl space-y-5">
      <Card className="p-6 space-y-5">
        <Field label="Course file (.json)" htmlFor="file">
          <input
            id="file"
            name="file"
            type="file"
            accept="application/json,.json"
            className="block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-ink file:text-white file:px-4 file:py-2.5 file:font-medium file:cursor-pointer"
          />
        </Field>
        <div className="flex items-center gap-3 text-xs uppercase tracking-widest text-muted">
          <span className="h-px flex-1 bg-line" /> or paste it <span className="h-px flex-1 bg-line" />
        </div>
        <Field label="Course content" htmlFor="json">
          <textarea id="json" name="json" rows={8} spellCheck={false} className={`${inputCls} font-code text-xs`} placeholder='{ "format": "course-v1", "title": "…", "units": [ … ] }' />
        </Field>
      </Card>
      {state?.error && <Alert tone="bad">{state.error}</Alert>}
      <button disabled={pending} className={btn("primary", "lg")}>
        {pending ? "Importing…" : "Import the course"}
      </button>
    </form>
  );
}
