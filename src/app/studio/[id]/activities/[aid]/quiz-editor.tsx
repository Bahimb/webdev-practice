"use client";

import { useState } from "react";
import type { Question, QuizData, Tr } from "@/lib/types";
import { Card, Pill, btn } from "@/components/ui";
import { CodeArea, Label, TrInput, iconBtn, smallInput } from "./fields";

/** A question while it is being edited: every kind's fields are kept, so switching kind loses nothing. */
export type QDraft = {
  id: string;
  kind: "single" | "multiple" | "short";
  prompt: Tr;
  code: string;
  options: string[];
  answer: number[];
  accepted: string;
  explain: Tr;
  showCode: boolean;
  showExplain: boolean;
};

const LETTERS = "ABCDEFGHIJ";
const newId = () => `q-${Math.random().toString(36).slice(2, 9)}`;

export function toDraft(q: Question): QDraft {
  return {
    id: q.id,
    kind: q.kind,
    prompt: { text: q.prompt.text, tr: q.prompt.tr ?? "" },
    code: q.code ?? "",
    options: q.kind === "short" ? ["", ""] : [...q.options],
    answer: q.kind === "short" ? [] : [...q.answer],
    accepted: q.kind === "short" ? q.accepted.join("\n") : "",
    explain: { text: q.explain?.text ?? "", tr: q.explain?.tr ?? "" },
    showCode: !!q.code,
    showExplain: !!q.explain?.text,
  };
}

export function blankDraft(kind: QDraft["kind"] = "single"): QDraft {
  return {
    id: newId(),
    kind,
    prompt: { text: "" },
    code: "",
    options: ["", "", ""],
    answer: [],
    accepted: "",
    explain: { text: "" },
    showCode: false,
    showExplain: false,
  };
}

/** What the server will receive (it cleans it again). */
export function fromDrafts(ds: QDraft[]): QuizData {
  return {
    questions: ds.map((d) => {
      const base = {
        id: d.id,
        prompt: d.prompt,
        ...(d.code.trim() ? { code: d.code } : {}),
        ...(d.explain.text.trim() ? { explain: d.explain } : {}),
      };
      if (d.kind === "short") {
        return { ...base, kind: "short", accepted: d.accepted.split("\n").map((s) => s.trim()).filter(Boolean) };
      }
      // drop empty options and remap the right answers
      const keep = d.options.map((o, i) => [o, i] as const).filter(([o]) => o.trim() !== "");
      const answer = keep.map(([, i], k) => (d.answer.includes(i) ? k : -1)).filter((k) => k >= 0);
      return { ...base, kind: d.kind, options: keep.map(([o]) => o), answer };
    }) as Question[],
  };
}

export function problems(d: QDraft): string[] {
  const p: string[] = [];
  if (!d.prompt.text.trim()) p.push("No question text");
  if (d.kind === "short") {
    if (!d.accepted.trim()) p.push("No accepted answer");
  } else {
    const filled = d.options.filter((o) => o.trim()).length;
    if (filled < 2) p.push("Needs 2 options");
    if (!d.answer.some((i) => d.options[i]?.trim())) p.push("No right answer");
  }
  return p;
}

// ───────────── Text format for quick adding ─────────────

/**
 * Turns text like this into questions:
 *   What does HTML stand for?
 *   * HyperText Markup Language   (right answer)
 *   - Home Tool Markup Language   (wrong answer)
 *   > Explanation shown after
 * A line starting with "=" is an accepted answer (the question becomes short answer),
 * and "~" is the translation of the question. Questions are separated by an empty line.
 */
export function parseQuestions(text: string): QDraft[] {
  const t = text.trim();
  if (t.startsWith("[") || t.startsWith("{")) {
    const raw = JSON.parse(t);
    const list = Array.isArray(raw) ? raw : Array.isArray(raw.questions) ? raw.questions : [];
    return list.map((q: Question) => ({
      ...toDraft({ ...q, prompt: typeof q.prompt === "string" ? { text: q.prompt } : q.prompt } as Question),
      id: newId(),
    }));
  }
  const out: QDraft[] = [];
  for (const block of t.split(/\n\s*\n/)) {
    const d = blankDraft();
    d.options = [];
    const promptLines: string[] = [];
    const accepted: string[] = [];
    for (const raw of block.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const m = line.match(/^([*+\-=>~])\s?(.*)$/);
      if (!m) {
        promptLines.push(line.replace(/^(\d+[.)]|Q\d*[:.)])\s*/i, ""));
        continue;
      }
      const [, mark, rest] = m;
      if (mark === "*" || mark === "+") {
        d.answer.push(d.options.length);
        d.options.push(rest);
      } else if (mark === "-") d.options.push(rest);
      else if (mark === "=") accepted.push(rest);
      else if (mark === ">") {
        d.explain.text = d.explain.text ? `${d.explain.text} ${rest}` : rest;
        d.showExplain = true;
      } else if (mark === "~") d.prompt.tr = d.prompt.tr ? `${d.prompt.tr} ${rest}` : rest;
    }
    d.prompt.text = promptLines.join(" ");
    if (!d.prompt.text) continue;
    if (accepted.length) {
      d.kind = "short";
      d.accepted = accepted.join("\n");
      d.options = ["", ""];
    } else {
      d.kind = d.answer.length > 1 ? "multiple" : "single";
      while (d.options.length < 2) d.options.push("");
    }
    out.push(d);
  }
  return out;
}

// ───────────── Editor ─────────────

export function QuizEditor({ drafts, onChange }: { drafts: QDraft[]; onChange: (d: QDraft[]) => void }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(drafts.length <= 3 ? drafts.map((d) => d.id) : []));
  const [pasting, setPasting] = useState(drafts.length === 0);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState("");

  const update = (i: number, patch: Partial<QDraft>) => onChange(drafts.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  const toggle = (id: string, on?: boolean) =>
    setOpen((s) => {
      const n = new Set(s);
      if (on ?? !n.has(id)) n.add(id);
      else n.delete(id);
      return n;
    });
  const add = (kind: QDraft["kind"]) => {
    const d = blankDraft(kind);
    onChange([...drafts, d]);
    toggle(d.id, true);
    requestAnimationFrame(() => document.getElementById(`q-${d.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };
  const move = (i: number, dir: -1 | 1) => {
    const n = [...drafts];
    [n[i], n[i + dir]] = [n[i + dir], n[i]];
    onChange(n);
  };

  const incomplete = drafts.filter((d) => problems(d).length > 0).length;
  const allOpen = drafts.length > 0 && drafts.every((d) => open.has(d.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl font-semibold">Questions</h2>
        <Pill>{drafts.length}</Pill>
        {incomplete > 0 && <Pill tone="warn">{incomplete} incomplete</Pill>}
        <div className="ml-auto flex gap-2">
          {drafts.length > 0 && (
            <button type="button" className={btn("ghost", "sm")} onClick={() => setOpen(allOpen ? new Set() : new Set(drafts.map((d) => d.id)))}>
              {allOpen ? "Collapse all" : "Expand all"}
            </button>
          )}
          <button type="button" className={btn("secondary", "sm")} onClick={() => setPasting((p) => !p)} aria-expanded={pasting}>
            Add from text…
          </button>
        </div>
      </div>

      {pasting && (
        <Card className="p-5 space-y-3 animate-rise">
          <div className="grid md:grid-cols-[1fr_260px] gap-4">
            <div>
              <Label hint="Separate questions with an empty line">Type or paste questions</Label>
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                aria-label="Questions as text"
                rows={9}
                spellCheck={false}
                placeholder={"Which tag makes the biggest title?\n* <h1>\n- <h6>\n- <title>\n> h1 is the most important heading.\n\nWhat does CSS stand for?\n= Cascading Style Sheets"}
                className={`${smallInput} font-code text-[13px] leading-6`}
              />
            </div>
            <div className="text-xs text-muted space-y-1.5 rounded-xl bg-paper p-4 self-start">
              <p className="font-semibold text-ink-2 text-[13px] mb-2">How to write them</p>
              <p>
                <code className="chip">*</code> right option
              </p>
              <p>
                <code className="chip">-</code> wrong option
              </p>
              <p>
                <code className="chip">=</code> accepted answer (typed by the student)
              </p>
              <p>
                <code className="chip">&gt;</code> explanation shown after
              </p>
              <p>
                <code className="chip">~</code> translation of the question
              </p>
              <p className="pt-1">Two or more <code className="chip">*</code> make it a &quot;choose all that apply&quot; question. You can also paste JSON.</p>
            </div>
          </div>
          {pasteError && <p className="text-sm text-bad">{pasteError}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              className={btn("primary", "sm")}
              disabled={!pasteText.trim()}
              onClick={() => {
                try {
                  const added = parseQuestions(pasteText);
                  if (!added.length) return setPasteError("No question found. Write the question on one line, then its options under it.");
                  onChange([...drafts, ...added]);
                  setOpen((o) => new Set([...o, ...added.map((d) => d.id)]));
                  setPasteText("");
                  setPasteError("");
                  setPasting(false);
                } catch {
                  setPasteError("This JSON could not be read.");
                }
              }}
            >
              Add {pasteText.trim() ? parseCount(pasteText) : ""} question{parseCount(pasteText) === 1 ? "" : "s"}
            </button>
            <button type="button" className={btn("ghost", "sm")} onClick={() => setPasting(false)}>
              Cancel
            </button>
          </div>
        </Card>
      )}

      <ol className="space-y-3">
        {drafts.map((d, i) => {
          const isOpen = open.has(d.id);
          const probs = problems(d);
          return (
            <li key={d.id} id={`q-${d.id}`}>
              <Card className={`overflow-hidden ${probs.length && d.prompt.text ? "ring-1 ring-warn/30" : ""}`}>
                <div className="flex items-center gap-2 pl-4 pr-2 py-2.5">
                  <button type="button" onClick={() => toggle(d.id)} className="flex-1 min-w-0 flex items-center gap-3 text-left py-1" aria-expanded={isOpen}>
                    <span className="w-7 h-7 shrink-0 grid place-items-center rounded-lg bg-c-soft text-c-ink text-xs font-bold tabular-nums">{i + 1}</span>
                    <span className={`truncate ${d.prompt.text ? "font-medium" : "text-muted italic"}`}>{d.prompt.text || "New question"}</span>
                    <span className="hidden sm:inline-flex shrink-0">
                      <Pill>{d.kind === "short" ? "Typed answer" : d.kind === "multiple" ? "Several answers" : "One answer"}</Pill>
                    </span>
                    {probs.length > 0 && (
                      <span className="shrink-0">
                        <Pill tone="warn">{probs[0]}</Pill>
                      </span>
                    )}
                    <span className={`ml-auto shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden>
                      ▾
                    </span>
                  </button>
                  <div className="flex">
                    <button type="button" className={iconBtn} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                      ↑
                    </button>
                    <button type="button" className={iconBtn} disabled={i === drafts.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                      ↓
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      aria-label="Duplicate"
                      onClick={() => {
                        const c = { ...structuredClone(d), id: newId() };
                        onChange([...drafts.slice(0, i + 1), c, ...drafts.slice(i + 1)]);
                        toggle(c.id, true);
                      }}
                    >
                      ⧉
                    </button>
                    <button type="button" className={`${iconBtn} hover:!text-bad hover:!bg-bad-soft`} aria-label="Delete question" onClick={() => onChange(drafts.filter((_, k) => k !== i))}>
                      ✕
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-line px-4 sm:px-5 py-5 space-y-5 bg-gradient-to-b from-paper/40 to-transparent">
                    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Kind of question">
                      {(
                        [
                          ["single", "One right answer"],
                          ["multiple", "Several right answers"],
                          ["short", "Typed answer"],
                        ] as const
                      ).map(([k, l]) => (
                        <button
                          key={k}
                          type="button"
                          role="radio"
                          aria-checked={d.kind === k}
                          onClick={() => update(i, { kind: k, answer: k === "single" ? d.answer.slice(0, 1) : d.answer })}
                          className={`h-8 px-3 rounded-full text-sm border transition-colors ${
                            d.kind === k ? "bg-ink text-white border-ink" : "bg-surface border-line-2 text-ink-2 hover:border-ink"
                          }`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>

                    <div>
                      <Label>Question</Label>
                      <TrInput value={d.prompt} onChange={(t) => update(i, { prompt: t })} multiline autoFocus={!d.prompt.text} placeholder="Ask something. Use `backticks` for code." label="Question" />
                    </div>

                    {d.showCode ? (
                      <div>
                        <Label
                          hint={
                            <button type="button" className="hover:text-bad" onClick={() => update(i, { showCode: false, code: "" })}>
                              Remove
                            </button>
                          }
                        >
                          Code shown with the question
                        </Label>
                        <CodeArea value={d.code} onChange={(v) => update(i, { code: v })} rows={4} label="Code snippet" />
                      </div>
                    ) : null}

                    {d.kind === "short" ? (
                      <div>
                        <Label hint="One per line. Capitals, accents and extra spaces don't matter.">Accepted answers</Label>
                        <textarea
                          value={d.accepted}
                          onChange={(e) => update(i, { accepted: e.target.value })}
                          rows={3}
                          placeholder={"h1\n<h1>"}
                          className={`${smallInput} font-code`}
                        />
                      </div>
                    ) : (
                      <div>
                        <Label hint={d.kind === "single" ? "Click the letter of the right answer" : "Click every right answer"}>Options</Label>
                        <ul className="space-y-2">
                          {d.options.map((o, oi) => {
                            const right = d.answer.includes(oi);
                            return (
                              <li key={oi} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    update(i, {
                                      answer:
                                        d.kind === "single" ? [oi] : right ? d.answer.filter((x) => x !== oi) : [...d.answer, oi].sort((a, b) => a - b),
                                    })
                                  }
                                  aria-pressed={right}
                                  aria-label={`Option ${LETTERS[oi]} is ${right ? "right" : "wrong"}. Click to change.`}
                                  className={`w-9 h-9 shrink-0 grid place-items-center text-sm font-semibold border-2 transition-colors ${
                                    d.kind === "single" ? "rounded-full" : "rounded-lg"
                                  } ${right ? "bg-good border-good text-white" : "border-line-2 text-muted hover:border-good hover:text-good"}`}
                                >
                                  {right ? "✓" : LETTERS[oi]}
                                </button>
                                <input
                                  value={o}
                                  onChange={(e) => update(i, { options: d.options.map((x, k) => (k === oi ? e.target.value : x)) })}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" && d.options.length < 10) {
                                      e.preventDefault();
                                      const ul = e.currentTarget.closest("ul");
                                      update(i, { options: [...d.options.slice(0, oi + 1), "", ...d.options.slice(oi + 1)], answer: d.answer.map((x) => (x > oi ? x + 1 : x)) });
                                      requestAnimationFrame(() => ul?.querySelectorAll("input")[oi + 1]?.focus());
                                    }
                                  }}
                                  placeholder={`Option ${LETTERS[oi]}`}
                                  className={`${smallInput} ${right ? "border-good/40 bg-good-soft/40" : ""}`}
                                />
                                <button
                                  type="button"
                                  className={`${iconBtn} hover:!text-bad`}
                                  disabled={d.options.length <= 2}
                                  aria-label={`Remove option ${LETTERS[oi]}`}
                                  onClick={() =>
                                    update(i, {
                                      options: d.options.filter((_, k) => k !== oi),
                                      answer: d.answer.filter((x) => x !== oi).map((x) => (x > oi ? x - 1 : x)),
                                    })
                                  }
                                >
                                  ✕
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                        {d.options.length < 10 && (
                          <button type="button" onClick={() => update(i, { options: [...d.options, ""] })} className="mt-2 ml-11 text-sm font-medium text-c-ink hover:underline underline-offset-2">
                            + Add an option
                          </button>
                        )}
                      </div>
                    )}

                    {d.showExplain && (
                      <div>
                        <Label
                          hint={
                            <button type="button" className="hover:text-bad" onClick={() => update(i, { showExplain: false, explain: { text: "" } })}>
                              Remove
                            </button>
                          }
                        >
                          Explanation <span className="font-normal text-muted">(shown after answering)</span>
                        </Label>
                        <TrInput value={d.explain} onChange={(t) => update(i, { explain: t })} multiline placeholder="Why is this the answer?" label="Explanation" />
                      </div>
                    )}

                    {(!d.showCode || !d.showExplain) && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {!d.showCode && (
                          <button type="button" className={btn("ghost", "sm")} onClick={() => update(i, { showCode: true })}>
                            + Code snippet
                          </button>
                        )}
                        {!d.showExplain && (
                          <button type="button" className={btn("ghost", "sm")} onClick={() => update(i, { showExplain: true })}>
                            + Explanation
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap gap-2 rounded-2xl border-2 border-dashed border-line-2 p-3">
        <span className="text-sm text-muted self-center px-2">Add a question:</span>
        <button type="button" className={btn("secondary", "sm")} onClick={() => add("single")}>
          One right answer
        </button>
        <button type="button" className={btn("secondary", "sm")} onClick={() => add("multiple")}>
          Several right answers
        </button>
        <button type="button" className={btn("secondary", "sm")} onClick={() => add("short")}>
          Typed answer
        </button>
      </div>
    </div>
  );
}

function parseCount(text: string) {
  try {
    return parseQuestions(text).length;
  } catch {
    return 0;
  }
}
