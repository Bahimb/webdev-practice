"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { checkHtml } from "@/app/actions/student";
import { TrText } from "@/components/ui";
import type { CheckResult } from "@/lib/rules";
import type { Tr } from "@/lib/types";

type Props = {
  activityId: number;
  userId: number;
  file: string;
  steps: Tr[];
  starter: string;
  savedCode: string | null;
  savedAt: number;
  checkLabels: string[];
  next: { href: string; title: string } | null;
};

const INDENT = "    ";

export function HtmlWorkspace(p: Props) {
  const draftKey = `exo-draft:${p.userId}:${p.activityId}`;
  // Runs in the browser only (see loader), so it can read a newer draft right away.
  const [code, setCode] = useState(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const d = JSON.parse(raw) as { code: string; at: number };
        if (d.at > p.savedAt) return d.code;
      }
    } catch {}
    return p.savedCode ?? p.starter;
  });
  const [preview, setPreview] = useState(code);
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"task" | "code" | "preview">("task");
  const [pending, start] = useTransition();
  const gutter = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setPreview(code);
      try {
        localStorage.setItem(draftKey, JSON.stringify({ code, at: Date.now() }));
      } catch {}
    }, 300);
    return () => clearTimeout(t);
  }, [code, draftKey]);

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const ta = e.currentTarget;
    const { selectionStart: s, selectionEnd: end, value } = ta;
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      check();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      setCode(value.slice(0, s) + INDENT + value.slice(end));
      requestAnimationFrame(() => ta.setSelectionRange(s + INDENT.length, s + INDENT.length));
    } else if (e.key === "Enter") {
      const lineStart = value.lastIndexOf("\n", s - 1) + 1;
      const indent = value.slice(lineStart).match(/^[ \t]*/)?.[0] ?? "";
      if (indent) {
        e.preventDefault();
        const ins = "\n" + indent;
        setCode(value.slice(0, s) + ins + value.slice(end));
        requestAnimationFrame(() => ta.setSelectionRange(s + ins.length, s + ins.length));
      }
    }
  }

  function check() {
    setError(null);
    start(async () => {
      const res = await checkHtml(p.activityId, code);
      if ("error" in res) return setError(res.error);
      setResults(res.checks);
      setTab("task");
    });
  }

  function reset() {
    if (!confirm("Start again from the beginning? Your code will be replaced.")) return;
    setCode(p.starter);
    setResults(null);
  }

  const passed = results?.filter((r) => r.ok).length ?? 0;
  const allOk = results !== null && results.length > 0 && passed === results.length;
  const lines = code.split("\n").length;

  const panel = (name: typeof tab) => (tab === name ? "flex" : "hidden lg:flex");

  return (
    <div>
      {/* phone tabs */}
      <div className="lg:hidden grid grid-cols-3 gap-1 p-1 bg-paper-2 rounded-xl mb-3 text-sm font-medium">
        {(["task", "code", "preview"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`py-2 rounded-lg capitalize ${tab === t ? "bg-surface shadow-card" : "text-muted"}`}
          >
            {t}
            {t === "task" && results && (
              <span className={`ml-1.5 text-xs ${allOk ? "text-good" : "text-bad"}`}>
                {passed}/{results.length}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-[minmax(300px,360px)_1fr_1fr] gap-3 lg:h-[calc(100vh-13rem)] lg:min-h-[560px]">
        {/* Task + checks */}
        <section className={`${panel("task")} flex-col bg-surface border border-line rounded-2xl overflow-hidden min-h-[420px]`}>
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <h2 className="font-display font-semibold">Your task</h2>
            <code className="text-xs text-muted">{p.file}</code>
          </div>
          <div className="flex-1 overflow-y-auto">
            <ol className="px-5 py-4 space-y-4">
              {p.steps.map((s, k) => (
                <li key={k} className="flex gap-3 text-[15px]">
                  <span className="w-6 h-6 shrink-0 rounded-full bg-c-soft text-c-ink text-xs font-semibold grid place-items-center mt-0.5">
                    {k + 1}
                  </span>
                  <TrText t={s} className="leading-relaxed min-w-0" />
                </li>
              ))}
            </ol>

            <div className="border-t border-line px-5 py-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Checks</h3>
                {results && (
                  <span className={`text-sm font-semibold tabular-nums ${allOk ? "text-good" : "text-ink"}`}>
                    {passed}/{results.length}
                  </span>
                )}
              </div>
              {allOk && (
                <div className="mb-3 rounded-xl bg-good-soft text-good px-4 py-3 animate-pop">
                  <div className="font-semibold">Everything is correct! 🎉</div>
                  {p.next && (
                    <Link href={p.next.href} className="mt-2 inline-block text-sm font-medium underline underline-offset-4">
                      Next: {p.next.title} →
                    </Link>
                  )}
                </div>
              )}
              <ul className="space-y-1.5">
                {p.checkLabels.map((label, k) => {
                  const r = results?.[k];
                  return (
                    <li
                      key={k}
                      className={`flex items-start gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors ${
                        !r ? "bg-paper" : r.ok ? "bg-good-soft" : "bg-bad-soft"
                      }`}
                    >
                      <span
                        className={`w-5 h-5 shrink-0 rounded-full grid place-items-center text-[11px] font-bold mt-px ${
                          !r ? "border-2 border-line-2" : r.ok ? "bg-good text-white" : "bg-bad text-white"
                        }`}
                      >
                        {!r ? "" : r.ok ? "✓" : "✗"}
                      </span>
                      <span className="min-w-0 break-words">
                        <InlineCode text={label} />
                      </span>
                    </li>
                  );
                })}
              </ul>
              {!results && <p className="text-xs text-muted mt-3">Click Check to see which ones you got. Your code is saved each time.</p>}
            </div>
          </div>
        </section>

        {/* Editor */}
        <section className={`${panel("code")} flex-col bg-[#1f1f1a] border border-black rounded-2xl overflow-hidden min-h-[460px]`}>
          <div className="flex items-center gap-2 px-3 h-12 border-b border-white/10 text-sm shrink-0">
            <span className="text-white/80 font-code px-2">{p.file}</span>
            <button onClick={reset} className="ml-auto text-white/55 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-white/10">
              Reset
            </button>
            <button
              onClick={check}
              disabled={pending}
              title="Ctrl + Enter"
              className="inline-flex items-center gap-2 rounded-lg bg-marker text-ink px-3.5 py-1.5 font-semibold hover:brightness-105 disabled:opacity-60"
            >
              {pending ? "Checking…" : "Check ✓"}
            </button>
          </div>
          <div className="flex flex-1 min-h-0">
            <div ref={gutter} aria-hidden className="select-none text-right text-white/25 font-code text-[13px] leading-6 py-3 pl-3 pr-3 overflow-hidden">
              {Array.from({ length: lines }, (_, k) => (
                <div key={k}>{k + 1}</div>
              ))}
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={onKeyDown}
              onScroll={(e) => {
                if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
              }}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              dir="ltr"
              aria-label={`Code of ${p.file}`}
              className="flex-1 resize-none bg-transparent text-[#f2efe6] caret-marker font-code text-[13px] leading-6 py-3 pr-4 outline-none whitespace-pre overflow-auto selection:bg-white/20 selection:text-white"
            />
          </div>
          {error && <div className="px-4 py-2 text-sm bg-bad text-white">{error}</div>}
        </section>

        {/* Preview */}
        <section className={`${panel("preview")} flex-col bg-surface border border-line rounded-2xl overflow-hidden min-h-[460px]`}>
          <div className="flex items-center gap-3 px-4 h-12 border-b border-line shrink-0">
            <span className="flex gap-1.5" aria-hidden>
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
            </span>
            <span className="flex-1 text-xs text-muted bg-paper rounded-lg px-3 py-1.5 truncate font-code">{p.file}</span>
          </div>
          <iframe
            title="Preview of your page"
            srcDoc={preview}
            sandbox="allow-forms allow-modals allow-popups allow-scripts allow-presentation"
            className="flex-1 w-full bg-white"
          />
        </section>
      </div>
    </div>
  );
}

function InlineCode({ text }: { text: string }) {
  const parts = text.split(/(<[^>]+>|&[a-z]+;|\S+="[^"]*")/g);
  return (
    <>
      {parts.map((s, k) =>
        k % 2 ? (
          <code key={k} className="chip">
            {s}
          </code>
        ) : (
          <span key={k}>{s}</span>
        ),
      )}
    </>
  );
}
