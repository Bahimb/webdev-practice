"use client";

import { useActionState, useState } from "react";
import { deleteCourse, type ActionState } from "@/app/actions/studio";
import { btn, inputCls } from "@/components/ui";

export function DeleteCourse({ courseId, title }: { courseId: number; title: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [state, action, pending] = useActionState<ActionState, FormData>(deleteCourse.bind(null, courseId), undefined);

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={btn("danger", "sm")}>
        Delete…
      </button>
    );

  return (
    <form action={action} className="w-full space-y-2 animate-rise">
      <label className="block text-sm">
        Type <strong className="select-all">{title}</strong> to confirm
        <input name="confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoComplete="off" className={`${inputCls} mt-1.5`} />
      </label>
      {state?.error && <p className="text-sm text-bad">{state.error}</p>}
      <div className="flex gap-2">
        <button disabled={pending || typed !== title} className="inline-flex items-center h-9 px-4 rounded-xl bg-bad text-white font-medium disabled:opacity-40">
          {pending ? "Deleting…" : "Delete forever"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={btn("ghost", "sm") + " h-9"}>
          Cancel
        </button>
      </div>
    </form>
  );
}
