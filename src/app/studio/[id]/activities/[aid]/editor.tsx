"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteActivity, saveActivity, type ActionState } from "@/app/actions/studio";
import type { ExerciseData, HtmlExercise, QuizData, WrittenExercise } from "@/lib/types";
import { ActionButton } from "@/components/action-button";
import { Card, btn } from "@/components/ui";
import { Label, smallInput } from "./fields";
import { HtmlEditor, fromRDraft, toRDraft, type Builtin, type RDraft } from "./html-editor";
import { QuizEditor, fromDrafts, toDraft, type QDraft } from "./quiz-editor";
import { WrittenEditor } from "./written-editor";

type Props = {
  activityId: number;
  courseId: number;
  kind: "quiz" | "exercise";
  title: string;
  titleTr: string;
  unitId: number;
  data: QuizData | ExerciseData;
  units: { id: number; title: string }[];
  builtins: Builtin[];
  stats: { students: number; label: string };
};

type State = {
  title: string;
  titleTr: string;
  unitId: number;
  drafts: QDraft[];
  html: HtmlExercise | null;
  rules: RDraft[];
  written: WrittenExercise | null;
};

function payloadOf(kind: Props["kind"], s: State) {
  const data =
    kind === "quiz" ? fromDrafts(s.drafts) : s.html ? { ...s.html, checks: s.rules.map(fromRDraft) } : s.written;
  return { title: s.title, title_tr: s.titleTr, unit_id: s.unitId, data };
}

export function ActivityEditor(p: Props) {
  const [s, setS] = useState<State>(() => {
    const ex = p.data as ExerciseData;
    return {
      title: p.title,
      titleTr: p.titleTr,
      unitId: p.unitId,
      drafts: p.kind === "quiz" ? (p.data as QuizData).questions.map(toDraft) : [],
      html: p.kind === "exercise" && ex.type === "html" ? ex : null,
      rules: p.kind === "exercise" && ex.type === "html" ? ex.checks.map(toRDraft) : [],
      written: p.kind === "exercise" && ex.type === "written" ? ex : null,
    };
  });
  const current = JSON.stringify(payloadOf(p.kind, s));
  const [saved, setSaved] = useState(current);
  const [msg, setMsg] = useState<ActionState>(undefined);
  const [saving, start] = useTransition();
  const dirty = current !== saved;
  const set = (patch: Partial<State>) => {
    setS((x) => ({ ...x, ...patch }));
    setMsg(undefined);
  };

  const save = () =>
    start(async () => {
      const snapshot = current;
      try {
        const r = await saveActivity(p.activityId, JSON.parse(snapshot));
        setMsg(r);
        if (r?.ok) setSaved(snapshot);
      } catch {
        setMsg({ error: "Could not save. Check your connection and try again." });
      }
    });

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const status = saving ? (
    <span className="text-muted">Saving…</span>
  ) : msg?.error ? (
    <span className="text-bad">{msg.error}</span>
  ) : dirty ? (
    <span className="text-warn flex items-center gap-1.5">
      <span className="w-1.5 h-1.5 rounded-full bg-warn" /> Unsaved changes
    </span>
  ) : msg?.ok ? (
    <span className={msg.ok === "Saved." ? "text-good" : "text-warn"}>{msg.ok === "Saved." ? "✓ Saved" : msg.ok}</span>
  ) : (
    <span className="text-muted">All changes saved</span>
  );

  const kindLabel = p.kind === "quiz" ? "Quiz" : s.html ? "Coding exercise" : "Written exercise";

  return (
    <div>
      <div className="sticky top-16 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 mb-6 bg-paper/90 backdrop-blur-md border-b border-line">
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/studio/${p.courseId}`} className="text-sm text-muted hover:text-ink whitespace-nowrap">
            ← <span className="hidden sm:inline">Content</span>
          </Link>
          <span className="hidden sm:inline text-line-2" aria-hidden>
            /
          </span>
          <span className="hidden sm:inline text-sm font-medium truncate max-w-[40vw]">{s.title || "Untitled"}</span>
          <div className="text-xs sm:text-sm min-w-0 flex-1 sm:flex-none sm:ml-4 [&>span]:line-clamp-2" aria-live="polite">
            {status}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Link href={`/learn/${p.activityId}`} target="_blank" className={btn("ghost", "sm")}>
              Preview<span className="hidden sm:inline"> ↗</span>
            </Link>
            <button onClick={save} disabled={saving || (!dirty && !msg?.error)} className={btn("primary", "sm")} title="Ctrl+S">
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_300px] gap-8 items-start">
        <div className="min-w-0 space-y-8">
          <section className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-c-ink">{kindLabel}</div>
            <input
              value={s.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder="Title"
              aria-label="Title"
              className="w-full bg-transparent font-display text-3xl sm:text-4xl font-semibold tracking-tight outline-none placeholder:text-line-2 border-b-2 border-transparent focus:border-c pb-1"
            />
            <input
              value={s.titleTr}
              onChange={(e) => set({ titleTr: e.target.value })}
              dir="auto"
              placeholder="Title translation (optional)"
              aria-label="Title translation"
              className="w-full bg-transparent text-lg text-muted outline-none placeholder:text-line-2"
            />
          </section>

          {p.kind === "quiz" && <QuizEditor drafts={s.drafts} onChange={(drafts) => set({ drafts })} />}
          {s.html && <HtmlEditor data={s.html} onChange={(html) => set({ html })} rules={s.rules} onRules={(rules) => set({ rules })} builtins={p.builtins} />}
          {s.written && <WrittenEditor data={s.written} onChange={(written) => set({ written })} />}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-36">
          <Card className="p-5 space-y-4">
            <div>
              <Label>Session</Label>
              <select value={s.unitId} onChange={(e) => set({ unitId: Number(e.target.value) })} className={smallInput}>
                {p.units.map((u, i) => (
                  <option key={u.id} value={u.id}>
                    {i + 1}. {u.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-xl bg-paper px-4 py-3">
              <div className="font-display text-2xl font-semibold tabular-nums">{p.stats.students}</div>
              <div className="text-xs text-muted">{p.stats.label}</div>
              <Link href={`/studio/${p.courseId}/activities/${p.activityId}/results`} className="mt-2 inline-block text-sm font-medium text-c-ink hover:underline underline-offset-2">
                See results →
              </Link>
            </div>
          </Card>
          <Card className="p-5 text-sm text-muted space-y-2">
            <p>
              <kbd className="chip">Ctrl</kbd> + <kbd className="chip">S</kbd> saves.
            </p>
            <p>Use `backticks` around code in any text: it shows as code for students.</p>
            <p>Translations show under the text, in the student&apos;s language.</p>
          </Card>
          <ActionButton
            action={deleteActivity.bind(null, p.activityId)}
            className={`${btn("danger", "sm")} w-full`}
            confirm={`Delete "${p.title}" and all student results for it? This can't be undone.`}
          >
            Delete this activity
          </ActionButton>
        </aside>
      </div>
    </div>
  );
}
