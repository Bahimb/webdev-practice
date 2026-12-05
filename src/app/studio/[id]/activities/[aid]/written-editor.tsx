"use client";

import type { WrittenExercise } from "@/lib/types";
import { Label, StepsEditor, smallInput } from "./fields";

export function WrittenEditor({ data, onChange }: { data: WrittenExercise; onChange: (d: WrittenExercise) => void }) {
  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold">Question or instructions</h2>
        <StepsEditor steps={data.steps} onChange={(steps) => onChange({ ...data, steps })} />
      </section>
      <section className="grid sm:grid-cols-2 gap-6">
        <div>
          <Label>Students answer with</Label>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {(
              [
                ["text", "Text", "Sentences, explanations"],
                ["code", "Code", "Monospace box, keeps indentation"],
              ] as const
            ).map(([v, l, d]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={data.format === v}
                onClick={() => onChange({ ...data, format: v })}
                className={`text-left rounded-xl border-2 px-4 py-3 transition-colors ${
                  data.format === v ? "border-c bg-c-soft/60" : "border-line-2 bg-surface hover:border-ink"
                }`}
              >
                <div className={`font-medium ${v === "code" ? "font-code" : ""}`}>{l}</div>
                <div className="text-xs text-muted">{d}</div>
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label hint="You give the mark when you review it">Points</Label>
          <input
            type="number"
            min={1}
            max={1000}
            value={data.points}
            onChange={(e) => onChange({ ...data, points: Math.max(1, Number(e.target.value) || 1) })}
            className={`${smallInput} !w-32 text-lg font-semibold tabular-nums`}
          />
        </div>
      </section>
      <p className="text-sm text-muted rounded-xl bg-paper px-4 py-3">
        Answers arrive in <strong className="text-ink-2">Review</strong>. You give points and a comment; the student sees them on this exercise.
      </p>
    </div>
  );
}
