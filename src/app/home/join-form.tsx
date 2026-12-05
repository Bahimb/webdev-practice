"use client";

import { useActionState } from "react";
import { joinCourse, type JoinState } from "@/app/actions/student";
import { Alert, btn } from "@/components/ui";

export function JoinForm({ compact = false }: { compact?: boolean }) {
  const [state, action, pending] = useActionState<JoinState, FormData>(joinCourse, undefined);
  return (
    <form action={action} className="space-y-3">
      <div className={`flex gap-2 ${compact ? "" : "flex-col sm:flex-row"}`}>
        <label htmlFor="code" className="sr-only">
          Course code
        </label>
        <input
          id="code"
          name="code"
          required
          maxLength={12}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ABC123"
          className="flex-1 min-w-0 rounded-xl border border-line-2 bg-surface px-4 h-12 font-code text-lg uppercase tracking-[0.3em] placeholder:tracking-[0.3em] placeholder:text-line-2 outline-none focus:border-ink focus:ring-4 focus:ring-ink/5"
        />
        <button disabled={pending} className={btn("primary", "lg")}>
          {pending ? "Joining…" : "Join"}
        </button>
      </div>
      {state?.error && <Alert tone="bad">{state.error}</Alert>}
    </form>
  );
}
