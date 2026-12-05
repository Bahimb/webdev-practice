"use client";

import { useActionState, useState } from "react";
import { Alert, Field, btn, inputCls } from "./ui";
import { COLORS, COURSE_ICONS, courseVars } from "@/lib/site";
import { COURSE_COLORS, type CourseColor } from "@/lib/types";
import type { ActionState } from "@/app/actions/studio";

type Values = { title: string; title_tr: string; description: string; color: CourseColor; icon: string };

export function CourseForm({
  action,
  initial,
  submitLabel,
}: {
  action: (p: ActionState, fd: FormData) => Promise<ActionState>;
  initial?: Partial<Values>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, undefined);
  const [v, setV] = useState<Values>({
    title: initial?.title ?? "",
    title_tr: initial?.title_tr ?? "",
    description: initial?.description ?? "",
    color: initial?.color ?? "teal",
    icon: initial?.icon ?? "📘",
  });

  return (
    <form action={formAction} className="grid lg:grid-cols-[1fr_320px] gap-8 items-start">
      <div className="space-y-5">
        <Field label="Title" htmlFor="title">
          <input id="title" name="title" required maxLength={120} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} className={inputCls} placeholder="Networks, Python, Web Development…" />
        </Field>
        <Field label="Title in another language (optional)" htmlFor="title_tr" hint="Shown under the title, for example in Arabic or French.">
          <input id="title_tr" name="title_tr" dir="auto" maxLength={120} value={v.title_tr} onChange={(e) => setV({ ...v, title_tr: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Short description (optional)" htmlFor="description">
          <textarea id="description" name="description" rows={3} maxLength={1000} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} className={inputCls} />
        </Field>

        <fieldset>
          <legend className="text-sm font-medium mb-2">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {COURSE_COLORS.map((c) => (
              <label key={c} className="cursor-pointer" title={COLORS[c].name}>
                <input type="radio" name="color" value={c} checked={v.color === c} onChange={() => setV({ ...v, color: c })} className="sr-only peer" />
                <span
                  className="block w-9 h-9 rounded-full ring-2 ring-transparent ring-offset-2 ring-offset-paper peer-checked:ring-ink peer-focus-visible:ring-ink/50 transition"
                  style={{ background: COLORS[c].solid }}
                />
                <span className="sr-only">{COLORS[c].name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium mb-2">Icon</legend>
          <div className="flex flex-wrap gap-1.5">
            {COURSE_ICONS.map((ic) => (
              <label key={ic} className="cursor-pointer">
                <input type="radio" name="icon" value={ic} checked={v.icon === ic} onChange={() => setV({ ...v, icon: ic })} className="sr-only peer" />
                <span className="grid place-items-center w-10 h-10 rounded-xl text-xl border border-line bg-surface peer-checked:border-ink peer-checked:bg-paper-2 hover:bg-paper transition">
                  {ic}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {state?.error && <Alert tone="bad">{state.error}</Alert>}
        {state?.ok && <Alert tone="good">{state.ok}</Alert>}
        <button disabled={pending} className={btn("primary", "lg")}>
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>

      {/* live preview */}
      <div className="lg:sticky lg:top-24" aria-hidden>
        <div className="text-xs font-semibold uppercase tracking-[0.12em] text-muted mb-2">Preview</div>
        <div style={courseVars(v.color)} className="bg-surface border border-line rounded-2xl shadow-card overflow-hidden">
          <div className="h-1.5 bg-c" />
          <div className="p-5 flex items-start gap-3">
            <span className="w-11 h-11 rounded-xl bg-c-soft grid place-items-center text-xl">{v.icon}</span>
            <div className="min-w-0">
              <div className="font-display text-xl font-semibold leading-tight break-words">{v.title || "Course title"}</div>
              {v.title_tr && (
                <div dir="auto" className="text-sm text-muted">
                  {v.title_tr}
                </div>
              )}
            </div>
          </div>
          <div className="px-5 pb-5">
            <div className="h-1.5 rounded-full bg-paper-2 overflow-hidden">
              <div className="h-full w-2/5 bg-c rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
