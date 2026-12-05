"use client";

import type { ReactNode } from "react";
import type { Tr } from "@/lib/types";
import { inputCls } from "@/components/ui";

export const smallInput =
  "w-full rounded-lg border border-line-2 bg-surface px-3 py-2 text-sm outline-none placeholder:text-muted/70 focus:border-ink focus:ring-4 focus:ring-ink/5";

export const iconBtn = "w-8 h-8 shrink-0 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-paper-2 disabled:opacity-30 disabled:pointer-events-none";

export function Label({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 mb-1.5">
      <span className="text-sm font-medium">{children}</span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}

/** A text and its (optional) translation. */
export function TrInput({
  value,
  onChange,
  placeholder,
  multiline = false,
  autoFocus,
  label,
}: {
  value: Tr;
  onChange: (t: Tr) => void;
  placeholder?: string;
  multiline?: boolean;
  autoFocus?: boolean;
  label?: string;
}) {
  const Tag = multiline ? "textarea" : "input";
  return (
    <div className="rounded-xl border border-line-2 bg-surface focus-within:border-ink focus-within:ring-4 focus-within:ring-ink/5 transition-shadow overflow-hidden">
      <Tag
        value={value.text}
        onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...value, text: e.target.value })}
        placeholder={placeholder}
        aria-label={label}
        autoFocus={autoFocus}
        rows={multiline ? 2 : undefined}
        className="block w-full bg-transparent px-3.5 py-2.5 outline-none placeholder:text-muted/70 resize-y field-sizing-content min-h-11"
      />
      <input
        value={value.tr ?? ""}
        onChange={(e) => onChange({ ...value, tr: e.target.value })}
        dir="auto"
        placeholder="Translation (optional)"
        aria-label={label ? `${label}: translation` : "Translation"}
        className="block w-full bg-paper/60 border-t border-dashed border-line px-3.5 py-2 text-sm outline-none placeholder:text-muted/60"
      />
    </div>
  );
}

/** Numbered instructions for an exercise. */
export function StepsEditor({ steps, onChange }: { steps: Tr[]; onChange: (s: Tr[]) => void }) {
  const set = (i: number, t: Tr) => onChange(steps.map((s, k) => (k === i ? t : s)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...steps];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2.5">
      {steps.map((s, i) => (
        <div key={i} className="flex gap-2 items-start">
          <span className="mt-2.5 w-6 h-6 shrink-0 grid place-items-center rounded-full bg-c-soft text-c-ink text-xs font-semibold">{i + 1}</span>
          <div className="flex-1 min-w-0">
            <TrInput value={s} onChange={(t) => set(i, t)} multiline placeholder="What the student must do. Use `backticks` for code." label={`Step ${i + 1}`} />
          </div>
          <div className="flex flex-col">
            <button type="button" className={iconBtn} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move step up">
              ↑
            </button>
            <button type="button" className={iconBtn} disabled={i === steps.length - 1} onClick={() => move(i, 1)} aria-label="Move step down">
              ↓
            </button>
            <button type="button" className={`${iconBtn} hover:!text-bad`} onClick={() => onChange(steps.filter((_, k) => k !== i))} aria-label="Remove step">
              ✕
            </button>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...steps, { text: "" }])} className="text-sm font-medium text-c-ink hover:underline underline-offset-2 ml-8">
        + Add a step
      </button>
    </div>
  );
}

/** A plain code box: Tab indents, Enter keeps the indentation. */
export function CodeArea({
  value,
  onChange,
  rows = 12,
  label,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  label?: string;
  placeholder?: string;
}) {
  return (
    <textarea
      value={value}
      aria-label={label}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        const el = e.currentTarget;
        const { selectionStart: a, selectionEnd: b, value: v } = el;
        let insert: string | null = null;
        if (e.key === "Tab" && !e.shiftKey) insert = "    ";
        if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
          const line = v.slice(v.lastIndexOf("\n", a - 1) + 1, a);
          insert = "\n" + (line.match(/^\s*/)?.[0] ?? "");
        }
        if (insert === null) return;
        e.preventDefault();
        const next = v.slice(0, a) + insert + v.slice(b);
        onChange(next);
        requestAnimationFrame(() => el.setSelectionRange(a + insert.length, a + insert.length));
      }}
      rows={rows}
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      className="block w-full rounded-xl bg-[#1d1c19] text-[#f2efe6] caret-marker font-code text-[13px] leading-6 px-4 py-3 outline-none whitespace-pre overflow-auto resize-y focus:ring-4 focus:ring-ink/10 placeholder:text-white/30"
    />
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}
