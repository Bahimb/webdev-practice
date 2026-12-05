// Shared types (safe to use in the browser and on the server).

/** A text with an optional translation shown under it (any language, RTL is detected). */
export type Tr = { text: string; tr?: string };

export type ChoiceQuestion = {
  id: string;
  kind: "single" | "multiple";
  prompt: Tr;
  code?: string;
  options: string[];
  /** Indexes of the correct options. */
  answer: number[];
  explain?: Tr;
};

export type ShortQuestion = {
  id: string;
  kind: "short";
  prompt: Tr;
  code?: string;
  /** Accepted answers. Case and extra spaces are ignored. */
  accepted: string[];
  explain?: Tr;
};

export type Question = ChoiceQuestion | ShortQuestion;

export type QuizData = { questions: Question[] };

/** A rule that checks a student's HTML page. */
export type Rule =
  | { type: "exists"; label: string; selector: string; min?: number; max?: number }
  | { type: "text"; label: string; selector: string; pattern: string }
  | { type: "contains"; label: string; selector: string; child: string; min?: number }
  | { type: "every"; label: string; selector: string; child: string; min?: number }
  | { type: "same_attr"; label: string; selector: string; attr: string; min?: number }
  | { type: "source"; label: string; pattern: string; negate?: boolean }
  | { type: "order"; label: string; patterns: string[] }
  | { type: "builtin"; label: string; name: string; arg?: string };

export type RuleType = Rule["type"];

export type HtmlExercise = {
  type: "html";
  file: string;
  steps: Tr[];
  starter: string;
  checks: Rule[];
};

export type WrittenExercise = {
  type: "written";
  steps: Tr[];
  format: "text" | "code";
  points: number;
};

export type ExerciseData = HtmlExercise | WrittenExercise;

export type ActivityKind = "quiz" | "exercise";

export type CourseColor = "teal" | "indigo" | "rose" | "amber" | "violet" | "sky" | "lime" | "slate";

export const COURSE_COLORS: CourseColor[] = ["teal", "indigo", "rose", "amber", "violet", "sky", "lime", "slate"];

/** A whole course as a file (export / import / seed). */
export type CourseFile = {
  format: "course-v1";
  title: string;
  title_tr?: string;
  description?: string;
  color?: CourseColor;
  icon?: string;
  units: {
    title: string;
    title_tr?: string;
    published?: boolean;
    activities: (
      | { kind: "quiz"; title: string; title_tr?: string; data: QuizData }
      | { kind: "exercise"; title: string; title_tr?: string; data: ExerciseData }
    )[];
  }[];
};
