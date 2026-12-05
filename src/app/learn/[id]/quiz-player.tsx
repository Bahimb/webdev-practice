"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { submitQuiz } from "@/app/actions/student";
import { Alert, ProgressRing, Rich, TrText, btn } from "@/components/ui";
import type { QuestionResult } from "@/lib/grading";
import type { Tr } from "@/lib/types";

export type PlayerQuestion = {
  id: string;
  kind: "single" | "multiple" | "short";
  prompt: Tr;
  code?: string;
  /** shuffled options with their original index */
  options: { text: string; index: number }[];
};

type Answers = Record<string, number[] | string>;
type Results = { score: number; total: number; byId: Record<string, QuestionResult> };

const LETTERS = "ABCDEFGHIJ";

function isAnswered(q: PlayerQuestion, a: number[] | string | undefined) {
  return q.kind === "short" ? typeof a === "string" && a.trim() !== "" : Array.isArray(a) && a.length > 0;
}

function looksLikeCode(text: string) {
  return /^(<|&|[a-z-]+=)/.test(text);
}

export function QuizPlayer({
  activityId,
  questions,
  courseHref,
  next,
}: {
  activityId: number;
  questions: PlayerQuestion[];
  courseHref: string;
  next: { href: string; title: string } | null;
}) {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const q = questions[i];
  const answeredCount = questions.filter((qq) => isAnswered(qq, answers[qq.id])).length;
  const last = i === questions.length - 1;

  const choose = useCallback(
    (index: number) => {
      setAnswers((prev) => {
        const cur = (prev[q.id] as number[] | undefined) ?? [];
        if (q.kind === "single") return { ...prev, [q.id]: [index] };
        return { ...prev, [q.id]: cur.includes(index) ? cur.filter((x) => x !== index) : [...cur, index] };
      });
    },
    [q],
  );

  const submit = useCallback(() => {
    setError(null);
    start(async () => {
      const res = await submitQuiz(activityId, answers);
      if ("error" in res) return setError(res.error);
      setResults({ score: res.score, total: res.total, byId: Object.fromEntries(res.results.map((r) => [r.id, r])) });
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }, [activityId, answers]);

  // Keyboard: 1-9 or A-J to choose, Enter / → for next, ← for back.
  useEffect(() => {
    if (results) return;
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") {
        if (e.key === "Enter" && q.kind === "short") {
          e.preventDefault();
          if (last) submit();
          else setI((x) => x + 1);
        }
        return;
      }
      if (q.kind !== "short") {
        const k = e.key.toUpperCase();
        const n = /^[1-9]$/.test(k) ? Number(k) - 1 : LETTERS.indexOf(k);
        if (n >= 0 && n < q.options.length && k.length === 1) {
          choose(q.options[n].index);
          return;
        }
      }
      if ((e.key === "Enter" || e.key === "ArrowRight") && !last) setI((x) => x + 1);
      if (e.key === "ArrowLeft" && i > 0) setI((x) => x - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, i, last, results, choose, submit]);

  function retry() {
    setAnswers({});
    setResults(null);
    setI(0);
    router.refresh(); // new shuffle
  }

  if (results) {
    return <ResultsView results={results} questions={questions} answers={answers} onRetry={retry} courseHref={courseHref} next={next} />;
  }

  const cur = answers[q.id];

  return (
    <div className="max-w-3xl mx-auto">
      {/* progress */}
      <div className="flex items-center gap-1.5 mb-6" role="tablist" aria-label="Questions">
        {questions.map((qq, k) => (
          <button
            key={qq.id}
            role="tab"
            aria-selected={k === i}
            aria-label={`Question ${k + 1}${isAnswered(qq, answers[qq.id]) ? ", answered" : ""}`}
            onClick={() => setI(k)}
            className={`h-2 flex-1 rounded-full transition-colors ${
              k === i ? "bg-ink" : isAnswered(qq, answers[qq.id]) ? "bg-c" : "bg-line hover:bg-line-2"
            }`}
          />
        ))}
      </div>

      <div key={q.id} className="bg-surface border border-line rounded-3xl shadow-card p-6 sm:p-9 animate-rise">
        <div className="flex items-center justify-between gap-3 mb-5">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            Question {i + 1} of {questions.length}
          </span>
          {q.kind === "multiple" && <span className="text-xs font-semibold text-c-ink bg-c-soft rounded-full px-2.5 py-1">Several answers</span>}
          {q.kind === "short" && <span className="text-xs font-semibold text-c-ink bg-c-soft rounded-full px-2.5 py-1">Type your answer</span>}
        </div>

        <TrText t={q.prompt} className="font-display text-xl sm:text-2xl font-semibold leading-snug" trClassName="font-sans font-normal text-lg" />

        {q.code && (
          <pre dir="ltr" className="mt-5 bg-[#1f1f1a] text-[#f2efe6] text-sm rounded-2xl p-4 overflow-x-auto leading-6">
            <code>{q.code}</code>
          </pre>
        )}

        <div className="mt-7">
          {q.kind === "short" ? (
            <input
              autoFocus
              value={(cur as string) ?? ""}
              onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
              placeholder="Your answer"
              dir="auto"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-2xl border-2 border-line-2 bg-surface px-4 h-14 text-lg outline-none focus:border-ink"
            />
          ) : (
            <div className="grid gap-2.5">
              {q.options.map((o, k) => {
                const picked = Array.isArray(cur) && cur.includes(o.index);
                return (
                  <button
                    key={o.index}
                    type="button"
                    onClick={() => choose(o.index)}
                    aria-pressed={picked}
                    className={`group flex items-center gap-4 text-left rounded-2xl border-2 px-4 py-3.5 transition-all ${
                      picked ? "border-ink bg-paper shadow-card" : "border-line hover:border-line-2 hover:bg-paper/60"
                    }`}
                  >
                    <span
                      className={`w-8 h-8 shrink-0 grid place-items-center text-sm font-semibold transition-colors ${
                        q.kind === "multiple" ? "rounded-lg" : "rounded-full"
                      } ${picked ? "bg-ink text-white" : "bg-paper-2 text-ink-2 group-hover:bg-line"}`}
                    >
                      {picked && q.kind === "multiple" ? "✓" : LETTERS[k]}
                    </span>
                    <span className="flex-1 min-w-0 break-words" dir="auto">
                      {looksLikeCode(o.text) ? <code className="text-[0.95em]">{o.text}</code> : <Rich text={o.text} />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <Alert tone="bad">{error}</Alert>
        </div>
      )}

      <div className="mt-6 flex items-center gap-3">
        <button onClick={() => setI((x) => x - 1)} disabled={i === 0} className={btn("ghost")}>
          ← Back
        </button>
        <span className="text-sm text-muted ml-auto hidden sm:block">
          {answeredCount}/{questions.length} answered · keys{" "}
          <kbd className="chip">1</kbd>–<kbd className="chip">{Math.min(4, q.options.length || 4)}</kbd> and{" "}
          <kbd className="chip">Enter</kbd>
        </span>
        {last ? (
          <button onClick={submit} disabled={pending || answeredCount === 0} className={`${btn("primary", "lg")} ml-auto sm:ml-0`}>
            {pending ? "Checking…" : answeredCount < questions.length ? `Submit (${questions.length - answeredCount} left)` : "Submit"}
          </button>
        ) : (
          <button onClick={() => setI((x) => x + 1)} className={`${btn("primary", "lg")} ml-auto sm:ml-0`}>
            {isAnswered(q, cur) ? "Next" : "Skip"} →
          </button>
        )}
      </div>
    </div>
  );
}

function ResultsView({
  results,
  questions,
  answers,
  onRetry,
  courseHref,
  next,
}: {
  results: Results;
  questions: PlayerQuestion[];
  answers: Answers;
  onRetry: () => void;
  courseHref: string;
  next: { href: string; title: string } | null;
}) {
  const pct = Math.round((results.score / results.total) * 100);
  const msg =
    pct === 100
      ? { t: "Perfect score!", d: "You know this session by heart.", e: "🏆" }
      : pct >= 80
        ? { t: "Very good!", d: "Read the few mistakes below, then try again for 100%.", e: "🎉" }
        : pct >= 50
          ? { t: "Good start", d: "Read the explanations below, then try again.", e: "💪" }
          : { t: "Keep going", d: "Review the lesson, read the explanations, and try again.", e: "📚" };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-surface border border-line rounded-3xl shadow-card p-6 sm:p-9 flex flex-col sm:flex-row items-center gap-6 sm:gap-8 animate-pop">
        <ProgressRing value={pct} size={120} stroke={10} label={<span className="text-2xl font-display">{results.score}/{results.total}</span>} />
        <div className="text-center sm:text-left flex-1">
          <div className="text-3xl mb-1" aria-hidden>
            {msg.e}
          </div>
          <h2 className="font-display text-3xl font-semibold">{msg.t}</h2>
          <p className="text-muted mt-1">{msg.d}</p>
          <div className="mt-5 flex flex-wrap justify-center sm:justify-start gap-2">
            <button onClick={onRetry} className={btn("secondary")}>
              Try again
            </button>
            {next ? (
              <Link href={next.href} className={btn("primary")}>
                Next: {next.title} →
              </Link>
            ) : (
              <Link href={courseHref} className={btn("primary")}>
                Back to the course
              </Link>
            )}
          </div>
        </div>
      </div>

      <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted mt-10 mb-3">Your answers</h3>
      <ol className="space-y-3">
        {questions.map((q, k) => {
          const r = results.byId[q.id];
          const mine = answers[q.id];
          return (
            <li key={q.id} className={`bg-surface border rounded-2xl p-5 ${r.correct ? "border-line" : "border-bad/30"}`}>
              <div className="flex gap-3">
                <span
                  className={`w-7 h-7 shrink-0 rounded-full grid place-items-center text-xs font-bold text-white ${
                    r.correct ? "bg-good" : "bg-bad"
                  }`}
                  aria-label={r.correct ? "Correct" : "Wrong"}
                >
                  {r.correct ? "✓" : "✗"}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-muted mb-1">Question {k + 1}</div>
                  <TrText t={q.prompt} className="font-medium" />
                  {q.code && (
                    <pre dir="ltr" className="mt-2 bg-paper-2 text-sm rounded-xl p-3 overflow-x-auto">
                      <code>{q.code}</code>
                    </pre>
                  )}
                  <div className="mt-3 grid gap-1.5 text-sm">
                    {q.kind === "short" ? (
                      <>
                        <div>
                          <span className="text-muted">You wrote: </span>
                          <span className={r.correct ? "text-good font-medium" : "text-bad font-medium line-through decoration-1"} dir="auto">
                            {typeof mine === "string" && mine.trim() ? mine : "—"}
                          </span>
                        </div>
                        {!r.correct && (
                          <div>
                            <span className="text-muted">Answer: </span>
                            <span className="text-good font-medium" dir="auto">
                              {(r.answer as string[])[0]}
                            </span>
                          </div>
                        )}
                      </>
                    ) : (
                      q.options.map((o) => {
                        const right = (r.answer as number[]).includes(o.index);
                        const picked = Array.isArray(mine) && mine.includes(o.index);
                        if (!right && !picked) return null;
                        return (
                          <div
                            key={o.index}
                            className={`flex items-center gap-2 rounded-xl px-3 py-2 ${right ? "bg-good-soft text-good" : "bg-bad-soft text-bad"}`}
                          >
                            <span className="font-bold" aria-hidden>
                              {right ? "✓" : "✗"}
                            </span>
                            <span className="text-ink break-words min-w-0" dir="auto">
                              {looksLikeCode(o.text) ? <code>{o.text}</code> : <Rich text={o.text} />}
                            </span>
                            <span className="ml-auto text-xs whitespace-nowrap">
                              {right && picked ? "your answer" : right ? "right answer" : "your answer"}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                  {r.explain && (
                    <div className="mt-3 rounded-xl bg-paper px-4 py-3 text-sm border-l-4 border-marker">
                      <TrText t={r.explain} />
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
