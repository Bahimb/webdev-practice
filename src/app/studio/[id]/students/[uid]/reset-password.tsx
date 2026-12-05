"use client";

import { useActionState, useState } from "react";
import { resetStudentPassword, type FormState } from "@/app/actions/auth";
import { btn, inputCls } from "@/components/ui";

export function ResetPassword({ studentId, name }: { studentId: number; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(resetStudentPassword, undefined);

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={btn("secondary", "sm")}>
        Reset password
      </button>
    );

  return (
    <form action={action} className="w-full sm:w-auto flex flex-wrap items-start gap-2 rounded-xl border border-line bg-surface p-2 shadow-card animate-rise">
      <input type="hidden" name="studentId" value={studentId} />
      <input
        name="password"
        type="text"
        minLength={6}
        required
        autoFocus
        autoComplete="off"
        placeholder={`New password for ${name.split(" ")[0]}`}
        aria-label="New password"
        className={`${inputCls} py-1.5 !w-56`}
      />
      <button disabled={pending} className={btn("primary", "sm") + " h-9"}>
        {pending ? "Saving…" : "Set"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className={btn("ghost", "sm") + " h-9"}>
        Close
      </button>
      {state?.error && <p className="w-full text-sm text-bad px-1">{state.error}</p>}
      {state?.ok && <p className="w-full text-sm text-good px-1">{state.ok}</p>}
    </form>
  );
}
