// Cleans data coming from editors or imported files, so the database only holds valid content.
import type {
  CourseColor,
  CourseFile,
  ExerciseData,
  Question,
  QuizData,
  Rule,
  Tr,
} from "./types";
import { COURSE_COLORS } from "./types";

const str = (v: unknown, max = 5000) => (typeof v === "string" ? v.slice(0, max) : "");
const int = (v: unknown, def: number, min = 0, max = 10000) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
};

export function cleanTr(v: unknown): Tr {
  const o = (v ?? {}) as Record<string, unknown>;
  if (typeof v === "string") return { text: v.slice(0, 5000) };
  const t: Tr = { text: str(o.text).trim() };
  const tr = str(o.tr).trim();
  if (tr) t.tr = tr;
  return t;
}

const slugId = (i: number) => `q${i + 1}-${Math.random().toString(36).slice(2, 7)}`;

export function cleanQuestion(v: unknown, i: number): Question | null {
  const o = (v ?? {}) as Record<string, unknown>;
  const id = str(o.id, 60).trim() || slugId(i);
  const prompt = cleanTr(o.prompt);
  if (!prompt.text) return null;
  const code = str(o.code, 4000);
  const explain = o.explain ? cleanTr(o.explain) : undefined;
  const base = { id, prompt, ...(code.trim() ? { code } : {}), ...(explain?.text ? { explain } : {}) };

  if (o.kind === "short") {
    const accepted = (Array.isArray(o.accepted) ? o.accepted : [])
      .map((a) => str(a, 300).trim())
      .filter(Boolean)
      .slice(0, 20);
    if (!accepted.length) return null;
    return { ...base, kind: "short", accepted };
  }

  const options = (Array.isArray(o.options) ? o.options : []).map((x) => str(x, 1000)).filter((x) => x.trim() !== "").slice(0, 10);
  if (options.length < 2) return null;
  const answer = [...new Set((Array.isArray(o.answer) ? o.answer : []).map((n) => Number(n)))].filter(
    (n) => Number.isInteger(n) && n >= 0 && n < options.length,
  );
  if (!answer.length) return null;
  const kind = o.kind === "multiple" || answer.length > 1 ? "multiple" : "single";
  return { ...base, kind, options, answer: kind === "single" ? [answer[0]] : answer.sort((a, b) => a - b) };
}

export function cleanQuiz(v: unknown): QuizData {
  const o = (v ?? {}) as Record<string, unknown>;
  const raw = Array.isArray(o.questions) ? o.questions : Array.isArray(v) ? (v as unknown[]) : [];
  const questions = raw.map(cleanQuestion).filter((q): q is Question => q !== null).slice(0, 200);
  // ids must be unique inside a quiz
  const seen = new Set<string>();
  for (const q of questions) {
    while (seen.has(q.id)) q.id = q.id + "x";
    seen.add(q.id);
  }
  return { questions };
}

const RULE_TYPES = ["exists", "text", "contains", "every", "same_attr", "source", "order", "builtin"];

export function cleanRule(v: unknown): Rule | null {
  const o = (v ?? {}) as Record<string, unknown>;
  const type = String(o.type);
  const label = str(o.label, 300).trim();
  if (!RULE_TYPES.includes(type) || !label) return null;
  const opt = (k: string) => (o[k] === undefined || o[k] === null || o[k] === "" ? undefined : int(o[k], 1));
  switch (type) {
    case "exists":
      return { type, label, selector: str(o.selector, 500), min: opt("min"), max: opt("max") };
    case "text":
      return { type, label, selector: str(o.selector, 500), pattern: str(o.pattern, 500) };
    case "contains":
    case "every":
      return { type, label, selector: str(o.selector, 500), child: str(o.child, 500), min: opt("min") };
    case "same_attr":
      return { type, label, selector: str(o.selector, 500), attr: str(o.attr, 100), min: opt("min") };
    case "source":
      return { type, label, pattern: str(o.pattern, 1000), negate: o.negate === true ? true : undefined };
    case "order":
      return {
        type,
        label,
        patterns: (Array.isArray(o.patterns) ? o.patterns : []).map((p) => str(p, 500)).filter(Boolean).slice(0, 10),
      };
    case "builtin":
      return { type, label, name: str(o.name, 60), arg: str(o.arg, 200) || undefined };
  }
  return null;
}

export function cleanExercise(v: unknown): ExerciseData {
  const o = (v ?? {}) as Record<string, unknown>;
  const steps = (Array.isArray(o.steps) ? o.steps : []).map(cleanTr).filter((s) => s.text).slice(0, 30);
  if (o.type === "written") {
    return { type: "written", steps, format: o.format === "code" ? "code" : "text", points: int(o.points, 10, 1, 1000) };
  }
  return {
    type: "html",
    file: str(o.file, 80).trim() || "index.html",
    steps,
    starter: str(o.starter, 50000),
    checks: (Array.isArray(o.checks) ? o.checks : []).map(cleanRule).filter((r): r is Rule => r !== null).slice(0, 60),
  };
}

export function cleanColor(v: unknown): CourseColor {
  return COURSE_COLORS.includes(v as CourseColor) ? (v as CourseColor) : "teal";
}

export function cleanCourseFile(v: unknown): CourseFile {
  const o = (v ?? {}) as Record<string, unknown>;
  if (o.format !== "course-v1") throw new Error("This is not a course file (format must be course-v1).");
  const title = str(o.title, 200).trim();
  if (!title) throw new Error("The course has no title.");
  return {
    format: "course-v1",
    title,
    title_tr: str(o.title_tr, 200).trim() || undefined,
    description: str(o.description, 2000),
    color: cleanColor(o.color),
    icon: str(o.icon, 16) || "📘",
    units: (Array.isArray(o.units) ? o.units : []).slice(0, 200).map((u) => {
      const uu = (u ?? {}) as Record<string, unknown>;
      return {
        title: str(uu.title, 200).trim() || "Session",
        title_tr: str(uu.title_tr, 200).trim() || undefined,
        published: uu.published === true,
        activities: (Array.isArray(uu.activities) ? uu.activities : []).slice(0, 200).map((a) => {
          const aa = (a ?? {}) as Record<string, unknown>;
          const title = str(aa.title, 200).trim() || "Untitled";
          const title_tr = str(aa.title_tr, 200).trim() || undefined;
          return aa.kind === "exercise"
            ? { kind: "exercise" as const, title, title_tr, data: cleanExercise(aa.data) }
            : { kind: "quiz" as const, title, title_tr, data: cleanQuiz(aa.data) };
        }),
      };
    }),
  };
}

/** Short answer comparison: case, accents and extra spaces don't matter. */
export function normalizeAnswer(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
