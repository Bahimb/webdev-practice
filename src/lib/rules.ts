import "server-only";
import { DOMParser } from "linkedom";
import type { Rule } from "./types";

export type CheckResult = { label: string; ok: boolean };

/** Source with comments removed and whitespace squeezed (rules use this). */
export function normalizeSource(src: string) {
  return src.replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ").trim();
}

const textOf = (el: Element) =>
  ((el.textContent ?? "").trim() || (el.getAttribute("value") ?? "")).replace(/\s+/g, " ").trim();

const re = (pattern: string) => new RegExp(pattern, "i");

const FIELD_SKIP = ["submit", "button", "reset", "hidden"];

/** Checks that are hard to write as a simple rule. */
export const BUILTINS: Record<string, { description: string; run: (doc: Document, arg?: string) => boolean }> = {
  "labels-linked": {
    description: "Every form field has a <label for=\"…\"> that matches its id",
    run: (doc) => {
      const fields = Array.from(doc.querySelectorAll("input, select, textarea")).filter(
        (el) => !FIELD_SKIP.includes((el.getAttribute("type") ?? "").toLowerCase()),
      );
      const fors = new Set(Array.from(doc.querySelectorAll("label")).map((l) => l.getAttribute("for")));
      return fields.length > 0 && fields.every((el) => !!el.getAttribute("id") && fors.has(el.getAttribute("id")));
    },
  },
  "rowspan-next-row": {
    description: "In a table, the row after a rowspan=\"2\" cell has one cell less",
    run: (doc) => {
      const rows = Array.from(doc.querySelectorAll("table tr"));
      const i = rows.findIndex((r) => r.querySelector('[rowspan="2"]'));
      if (i < 0 || i + 1 >= rows.length) return false;
      const cells = (r: Element) => Array.from(r.children).filter((c) => /^t[dh]$/i.test(c.tagName)).length;
      return cells(rows[i + 1]) === cells(rows[i]) - 1;
    },
  },
  "checked-radio-label": {
    description: "The radio button chosen by default (checked) is the one whose value or text contains the word given",
    run: (doc, arg = "") =>
      Array.from(doc.querySelectorAll('input[type="radio"][checked]')).some((r) => {
        const around = [
          r.getAttribute("value"),
          r.getAttribute("id"),
          r.nextSibling?.textContent,
          r.parentElement?.textContent,
        ].join(" ");
        return re(arg).test(around);
      }),
  },
};

function runRule(rule: Rule, doc: Document, norm: string): boolean {
  switch (rule.type) {
    case "exists": {
      const n = doc.querySelectorAll(rule.selector).length;
      return n >= (rule.min ?? 1) && (rule.max === undefined || n <= rule.max);
    }
    case "text":
      return Array.from(doc.querySelectorAll(rule.selector)).some((el) => re(rule.pattern).test(textOf(el)));
    case "contains":
      return Array.from(doc.querySelectorAll(rule.selector)).some(
        (el) => el.querySelectorAll(rule.child).length >= (rule.min ?? 1),
      );
    case "every": {
      const els = Array.from(doc.querySelectorAll(rule.selector));
      return els.length >= (rule.min ?? 1) && els.every((el) => el.querySelector(rule.child) !== null);
    }
    case "same_attr": {
      const vals = Array.from(doc.querySelectorAll(rule.selector)).map((el) => el.getAttribute(rule.attr) ?? "");
      return vals.length >= (rule.min ?? 2) && vals[0] !== "" && vals.every((v) => v === vals[0]);
    }
    case "source": {
      const hit = re(rule.pattern).test(norm);
      return rule.negate ? !hit : hit;
    }
    case "order": {
      let from = 0;
      for (const p of rule.patterns) {
        const m = re(p).exec(norm.slice(from));
        if (!m) return false;
        from += m.index + m[0].length;
      }
      return rule.patterns.length > 0;
    }
    case "builtin":
      return BUILTINS[rule.name]?.run(doc, rule.arg) ?? false;
  }
  return false;
}

export function runRules(rules: Rule[], code: string): CheckResult[] {
  const doc = new DOMParser().parseFromString(code, "text/html") as unknown as Document;
  const norm = normalizeSource(code);
  return rules.map((rule) => {
    let ok = false;
    try {
      ok = runRule(rule, doc, norm);
    } catch {
      ok = false; // bad selector or pattern
    }
    return { label: rule.label, ok };
  });
}
