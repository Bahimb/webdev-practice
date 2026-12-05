"use client";

import { useActionState, useState } from "react";
import { reviewSubmission, type ActionState } from "@/app/actions/studio";
import { Alert, Card, btn, inputCls } from "@/components/ui";

export function ReviewForm({
  userId,
  activityId,
  max,
  points,
  feedback,
  hasNext,
}: {
  userId: number;
  activityId: number;
  max: number;
  points: number | null;
  feedback: string;
  hasNext: boolean;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(reviewSubmission.bind(null, userId, activityId), undefined);
  const [p, setP] = useState<string>(points === null ? "" : String(points));
  const quick = max <= 10 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 4), Math.round(max / 2), Math.round((3 * max) / 4), max];

  return (
    <Card className="p-5">
      <form action={action} className="space-y-5">
        <div>
          <div className="flex items-baseline justify-between mb-2">
            <label htmlFor="points" className="text-sm font-medium">
              Points
            </label>
            <span className="text-xs text-muted">out of {max}</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              id="points"
              name="points"
              type="number"
              min={0}
              max={max}
              required
              value={p}
              onChange={(e) => setP(e.target.value)}
              className={`${inputCls} !w-24 text-2xl font-display font-semibold text-center tabular-nums`}
            />
            <span className="text-2xl text-muted font-display">/ {max}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {quick.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setP(String(v))}
                className={`min-w-9 h-9 px-2 rounded-lg text-sm font-semibold tabular-nums border transition-colors ${
                  p === String(v) ? "bg-c text-white border-c" : "bg-surface border-line-2 hover:border-ink"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="feedback" className="text-sm font-medium block mb-2">
            Comment for the student <span className="text-muted font-normal">(optional)</span>
          </label>
          <textarea id="feedback" name="feedback" rows={6} defaultValue={feedback} dir="auto" placeholder="What was good, what to improve…" className={inputCls} />
        </div>
        {state?.error && <Alert tone="bad">{state.error}</Alert>}
        {state?.ok && <Alert tone="good">{state.ok}</Alert>}
        <div className="flex flex-col gap-2">
          {hasNext && (
            <button name="then" value="next" disabled={pending} className={btn("course", "lg")}>
              {pending ? "Saving…" : "Save and next →"}
            </button>
          )}
          <button disabled={pending} className={btn(hasNext ? "secondary" : "course", hasNext ? "md" : "lg")}>
            {pending && !hasNext ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Card>
  );
}
