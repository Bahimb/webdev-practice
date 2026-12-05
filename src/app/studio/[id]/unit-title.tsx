"use client";

import { useActionState, useState } from "react";
import { renameUnit, type ActionState } from "@/app/actions/studio";
import { btn, inputCls } from "@/components/ui";

/** Session title that turns into a small form when you click "Rename". */
export function UnitTitle({ unitId, index, title, titleTr }: { unitId: number; index: number; title: string; titleTr: string | null }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (p, fd) => {
    const r = await renameUnit(unitId, p, fd);
    if (r?.ok) setEditing(false);
    return r;
  }, undefined);

  if (!editing) {
    return (
      <div className="min-w-48 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-lg font-semibold leading-tight sm:truncate">{title}</h2>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-xs text-muted hover:text-ink px-1.5 py-0.5 rounded-md hover:bg-paper-2 shrink-0"
            aria-label={`Rename session ${index + 1}`}
          >
            Rename
          </button>
        </div>
        {titleTr && (
          <p dir="auto" className="text-sm text-muted truncate text-left">
            {titleTr}
          </p>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="min-w-48 flex-1 grid sm:grid-cols-[1fr_1fr_auto] gap-2 items-start">
      <input name="title" defaultValue={title} required autoFocus aria-label="Session title" className={`${inputCls} py-2`} />
      <input name="title_tr" defaultValue={titleTr ?? ""} dir="auto" placeholder="Translation (optional)" aria-label="Translated title" className={`${inputCls} py-2`} />
      <div className="flex gap-1">
        <button disabled={pending} className={btn("primary", "sm") + " h-10"}>
          Save
        </button>
        <button type="button" onClick={() => setEditing(false)} className={btn("ghost", "sm") + " h-10"}>
          Cancel
        </button>
      </div>
      {state?.error && <p className="text-sm text-bad sm:col-span-3">{state.error}</p>}
    </form>
  );
}
