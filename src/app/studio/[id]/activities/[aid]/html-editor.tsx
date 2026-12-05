"use client";

import { useState, useTransition } from "react";
import { testRules } from "@/app/actions/studio";
import type { HtmlExercise, Rule, RuleType } from "@/lib/types";
import { Card, Pill, btn } from "@/components/ui";
import { CodeArea, StepsEditor, iconBtn, smallInput } from "./fields";

/** A check while it is being edited: plain strings, so inputs can be empty. */
export type RDraft = {
  key: string;
  type: RuleType;
  label: string;
  selector: string;
  min: string;
  max: string;
  pattern: string;
  child: string;
  attr: string;
  negate: boolean;
  patterns: string;
  name: string;
  arg: string;
};

export type Builtin = { name: string; description: string };

const newKey = () => Math.random().toString(36).slice(2, 9);

export function toRDraft(r: Rule): RDraft {
  const o = r as Partial<Record<string, unknown>>;
  const s = (k: string) => (o[k] === undefined || o[k] === null ? "" : String(o[k]));
  return {
    key: newKey(),
    type: r.type,
    label: r.label,
    selector: s("selector"),
    min: s("min"),
    max: s("max"),
    pattern: s("pattern"),
    child: s("child"),
    attr: s("attr"),
    negate: o.negate === true,
    patterns: r.type === "order" ? r.patterns.join("\n") : "",
    name: s("name"),
    arg: s("arg"),
  };
}

export function fromRDraft(d: RDraft): Record<string, unknown> {
  return {
    type: d.type,
    label: d.label,
    selector: d.selector,
    min: d.min,
    max: d.max,
    pattern: d.pattern,
    child: d.child,
    attr: d.attr,
    negate: d.negate,
    patterns: d.patterns.split("\n").map((p) => p.trim()).filter(Boolean),
    name: d.name,
    arg: d.arg,
  };
}

type Field = "selector" | "min" | "max" | "pattern" | "child" | "attr" | "negate" | "patterns" | "name" | "arg";

const TYPES: Record<RuleType, { name: string; help: string; fields: Field[] }> = {
  exists: {
    name: "Element exists",
    help: "The page has elements that match the CSS selector (at least “min”, and at most “max” if you set it).",
    fields: ["selector", "min", "max"],
  },
  text: {
    name: "Element has text",
    help: "An element matching the selector has a text (or value) that matches the pattern.",
    fields: ["selector", "pattern"],
  },
  contains: {
    name: "Element contains",
    help: "An element matching the selector has at least “min” children that match the second selector.",
    fields: ["selector", "child", "min"],
  },
  every: {
    name: "Each one contains",
    help: "At least “min” elements match the selector, and every one of them contains the second selector.",
    fields: ["selector", "child", "min"],
  },
  same_attr: {
    name: "Same attribute value",
    help: "All the elements matching the selector have the same value for this attribute (e.g. radio buttons sharing a name).",
    fields: ["selector", "attr", "min"],
  },
  source: {
    name: "Code matches",
    help: "Searches the student's code with a pattern (regular expression, case ignored). Comments are removed and spaces squeezed first.",
    fields: ["pattern", "negate"],
  },
  order: {
    name: "Appears in order",
    help: "Each pattern (one per line) must appear in the code after the one before it.",
    fields: ["patterns"],
  },
  builtin: { name: "Special check", help: "A ready-made check for things that are hard to describe with a selector.", fields: ["name", "arg"] },
};

const PLACEHOLDER: Record<Field, string> = {
  selector: 'e.g. form input[type="email"]',
  min: "1",
  max: "no limit",
  pattern: "e.g. hello|bonjour",
  child: "e.g. li",
  attr: "e.g. name",
  negate: "",
  patterns: "<head\n<body",
  name: "",
  arg: "",
};

const FIELD_LABEL: Record<Field, string> = {
  selector: "CSS selector",
  min: "Min",
  max: "Max",
  pattern: "Pattern",
  child: "Inside it",
  attr: "Attribute",
  negate: "",
  patterns: "Patterns, one per line",
  name: "Check",
  arg: "Word",
};

type TestRun = { solution?: boolean[]; starter?: boolean[]; snapshot: string };

export function HtmlEditor({
  data,
  onChange,
  rules,
  onRules,
  builtins,
}: {
  data: HtmlExercise;
  onChange: (d: HtmlExercise) => void;
  rules: RDraft[];
  onRules: (r: RDraft[]) => void;
  builtins: Builtin[];
}) {
  const [solution, setSolution] = useState(data.starter);
  const [run, setRun] = useState<TestRun | null>(null);
  const [testing, startTest] = useTransition();
  const [testError, setTestError] = useState("");
  const snapshot = JSON.stringify(rules.map(fromRDraft));
  const stale = run !== null && run.snapshot !== snapshot;

  const update = (i: number, patch: Partial<RDraft>) => onRules(rules.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const move = (i: number, dir: -1 | 1) => {
    const n = [...rules];
    [n[i], n[i + dir]] = [n[i + dir], n[i]];
    onRules(n);
  };

  const test = () =>
    startTest(async () => {
      setTestError("");
      try {
        const raw = rules.map(fromRDraft);
        const [a, b] = await Promise.all([testRules(raw, solution), testRules(raw, data.starter)]);
        setRun({ solution: a.map((r) => r.ok), starter: b.map((r) => r.ok), snapshot: JSON.stringify(raw) });
      } catch {
        setTestError("The test could not run. Try again.");
      }
    });

  const passSol = run?.solution?.filter(Boolean).length ?? 0;
  const passStart = run?.starter?.filter(Boolean).length ?? 0;

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold">What to build</h2>
        <StepsEditor steps={data.steps} onChange={(steps) => onChange({ ...data, steps })} />
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="font-display text-xl font-semibold mr-auto">Starter code</h2>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted">File name</span>
            <input value={data.file} onChange={(e) => onChange({ ...data, file: e.target.value })} className={`${smallInput} !w-40 font-code`} />
          </label>
        </div>
        <p className="text-sm text-muted -mt-1">What students find in the editor when they start. They can reset to it at any time.</p>
        <CodeArea value={data.starter} onChange={(starter) => onChange({ ...data, starter })} rows={12} label="Starter code" />
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-xl font-semibold">Automatic checks</h2>
          <Pill>{rules.length}</Pill>
        </div>
        <p className="text-sm text-muted -mt-2 max-w-2xl">
          When students press <strong className="text-ink-2">Check</strong>, each check is run on their code and they see its label with ✓ or ✗. Write the label as an
          instruction they understand.
        </p>

        <ol className="space-y-3">
          {rules.map((r, i) => {
            const t = TYPES[r.type];
            const sol = !stale ? run?.solution?.[i] : undefined;
            const sta = !stale ? run?.starter?.[i] : undefined;
            return (
              <li key={r.key}>
                <Card className="p-4">
                  <div className="flex items-start gap-2">
                    <span className="mt-2 w-6 h-6 shrink-0 grid place-items-center rounded-full bg-c-soft text-c-ink text-xs font-semibold">{i + 1}</span>
                    <div className="flex-1 min-w-0 space-y-3">
                      <div className="grid sm:grid-cols-[1fr_190px] gap-2">
                        <input
                          value={r.label}
                          onChange={(e) => update(i, { label: e.target.value })}
                          placeholder="What students read, e.g. “The page has a level 1 title”"
                          aria-label="Label shown to students"
                          className={`${smallInput} font-medium`}
                        />
                        <select value={r.type} onChange={(e) => update(i, { type: e.target.value as RuleType })} className={smallInput} aria-label="Kind of check">
                          {(Object.keys(TYPES) as RuleType[]).map((k) => (
                            <option key={k} value={k}>
                              {TYPES[k].name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-2 items-end">
                        {t.fields.map((f) => {
                          if (f === "negate")
                            return (
                              <label key={f} className="flex items-center gap-2 text-sm h-9 px-1">
                                <input type="checkbox" checked={r.negate} onChange={(e) => update(i, { negate: e.target.checked })} className="accent-[var(--color-c)] w-4 h-4" />
                                Must <strong>not</strong> match
                              </label>
                            );
                          if (f === "name")
                            return (
                              <label key={f} className="flex-1 min-w-56">
                                <span className="block text-xs text-muted mb-1">{FIELD_LABEL[f]}</span>
                                <select value={r.name} onChange={(e) => update(i, { name: e.target.value })} className={smallInput}>
                                  <option value="">Choose…</option>
                                  {builtins.map((b) => (
                                    <option key={b.name} value={b.name}>
                                      {b.description}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            );
                          if (f === "arg" && r.name !== "checked-radio-label") return null;
                          if (f === "patterns")
                            return (
                              <label key={f} className="flex-1 min-w-56">
                                <span className="block text-xs text-muted mb-1">{FIELD_LABEL[f]}</span>
                                <textarea value={r.patterns} onChange={(e) => update(i, { patterns: e.target.value })} rows={3} placeholder={PLACEHOLDER[f]} className={`${smallInput} font-code`} spellCheck={false} />
                              </label>
                            );
                          const narrow = f === "min" || f === "max";
                          return (
                            <label key={f} className={narrow ? "w-24" : "flex-1 min-w-48"}>
                              <span className="block text-xs text-muted mb-1">{FIELD_LABEL[f]}</span>
                              <input
                                value={r[f] as string}
                                onChange={(e) => update(i, { [f]: e.target.value })}
                                placeholder={PLACEHOLDER[f]}
                                inputMode={narrow ? "numeric" : undefined}
                                spellCheck={false}
                                className={`${smallInput} ${narrow ? "" : "font-code"}`}
                              />
                            </label>
                          );
                        })}
                      </div>
                      <p className="text-xs text-muted">{t.help}</p>
                    </div>
                    <div className="flex flex-col items-center">
                      <button type="button" className={iconBtn} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move check up">
                        ↑
                      </button>
                      <button type="button" className={iconBtn} disabled={i === rules.length - 1} onClick={() => move(i, 1)} aria-label="Move check down">
                        ↓
                      </button>
                      <button type="button" className={`${iconBtn} hover:!text-bad hover:!bg-bad-soft`} onClick={() => onRules(rules.filter((_, k) => k !== i))} aria-label="Delete check">
                        ✕
                      </button>
                    </div>
                  </div>
                  {(sol !== undefined || sta !== undefined) && (
                    <div className="mt-3 ml-8 flex flex-wrap gap-2 text-xs">
                      <Pill tone={sol ? "good" : "bad"}>{sol ? "✓ passes on your solution" : "✗ fails on your solution"}</Pill>
                      <Pill tone={sta ? "warn" : "neutral"}>{sta ? "already passes on the starter" : "fails on the starter ✓"}</Pill>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={() => onRules([...rules, toRDraft({ type: "exists", label: "", selector: "" })])}
          className="w-full rounded-2xl border-2 border-dashed border-line-2 py-4 text-muted hover:text-ink hover:border-ink transition-colors font-medium"
        >
          + Add a check
        </button>
      </section>

      <section>
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-line bg-paper/50 flex flex-wrap items-center gap-3">
            <div className="mr-auto">
              <h2 className="font-display text-lg font-semibold">Test your checks</h2>
              <p className="text-sm text-muted">Paste a correct answer. Every check should pass on it, and fail on the starter code.</p>
            </div>
            <button type="button" onClick={test} disabled={testing || rules.length === 0} className={btn("course")}>
              {testing ? "Running…" : "Run the checks"}
            </button>
          </div>
          <div className="p-4">
            <CodeArea value={solution} onChange={setSolution} rows={12} label="Sample solution" />
            {testError && <p className="mt-3 text-sm text-bad">{testError}</p>}
            {run && (
              <div className={`mt-4 flex flex-wrap items-center gap-3 text-sm ${stale ? "opacity-50" : ""}`}>
                <Pill tone={passSol === rules.length ? "good" : "bad"}>
                  Solution: {passSol}/{run.solution?.length ?? 0} pass
                </Pill>
                <Pill tone={passStart === 0 ? "good" : "warn"}>
                  Starter: {passStart}/{run.starter?.length ?? 0} pass
                </Pill>
                {stale && <span className="text-muted">You changed the checks since. Run them again.</span>}
                {!stale && passSol === rules.length && passStart === 0 && <span className="text-good font-medium">Looks right 🎉</span>}
              </div>
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}
