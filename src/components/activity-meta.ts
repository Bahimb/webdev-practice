import type { Activity } from "@/lib/courses";
import type { ExerciseData, QuizData } from "@/lib/types";

export function activityType(a: Pick<Activity, "kind" | "data">): "quiz" | "html" | "written" {
  if (a.kind === "quiz") return "quiz";
  return (a.data as ExerciseData).type === "written" ? "written" : "html";
}

export function activityMeta(a: Pick<Activity, "kind" | "data">): string {
  const t = activityType(a);
  if (t === "quiz") {
    const n = (a.data as QuizData).questions.length;
    return `Quiz · ${n} question${n === 1 ? "" : "s"}`;
  }
  const ex = a.data as ExerciseData;
  if (ex.type === "html") return `Coding · ${ex.file}`;
  return `Written · ${ex.points} pts`;
}
