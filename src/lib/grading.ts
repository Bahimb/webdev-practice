import "server-only";
import type { QuizData, Tr } from "./types";
import { normalizeAnswer } from "./validate";

export type Answer = number[] | string;

export type QuestionResult = {
  id: string;
  correct: boolean;
  /** choice questions: right options. short questions: accepted answers. */
  answer: number[] | string[];
  explain?: Tr;
};

export function gradeQuiz(quiz: QuizData, answers: Record<string, Answer>) {
  const results: QuestionResult[] = quiz.questions.map((q) => {
    const given = answers[q.id];
    if (q.kind === "short") {
      const g = typeof given === "string" ? normalizeAnswer(given) : "";
      const correct = g !== "" && q.accepted.some((a) => normalizeAnswer(a) === g);
      return { id: q.id, correct, answer: q.accepted, explain: q.explain };
    }
    const g = Array.isArray(given) ? [...new Set(given)].sort((a, b) => a - b) : [];
    const right = [...q.answer].sort((a, b) => a - b);
    const correct = g.length === right.length && g.every((v, i) => v === right[i]);
    return { id: q.id, correct, answer: q.answer, explain: q.explain };
  });
  return { score: results.filter((r) => r.correct).length, total: quiz.questions.length, results };
}

/** Keeps only answers that make sense for each question. */
export function cleanAnswers(quiz: QuizData, raw: unknown): Record<string, Answer> {
  const src = (raw ?? {}) as Record<string, unknown>;
  const out: Record<string, Answer> = {};
  for (const q of quiz.questions) {
    const a = src[q.id];
    if (q.kind === "short") {
      if (typeof a === "string") out[q.id] = a.slice(0, 300);
    } else if (Array.isArray(a)) {
      out[q.id] = a.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < q.options.length);
    }
  }
  return out;
}
