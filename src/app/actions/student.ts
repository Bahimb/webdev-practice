"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getActivity, getCourseByCode } from "@/lib/courses";
import { canOpen } from "@/lib/access";
import { cleanAnswers, gradeQuiz, type QuestionResult } from "@/lib/grading";
import { runRules, type CheckResult } from "@/lib/rules";
import type { ExerciseData, QuizData } from "@/lib/types";

export type JoinState = { error?: string } | undefined;

export async function joinCourse(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const code = String(formData.get("code") ?? "").replace(/[\s-]/g, "").toUpperCase();
  if (code.length < 4) return { error: "Type the code your teacher gave you." };
  const course = await getCourseByCode(code);
  if (!course) return { error: `No course has the code ${code}. Check it with your teacher.` };
  await query("INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [user.id, course.id]);
  revalidatePath("/home");
  redirect(`/courses/${course.id}`);
}

async function openActivity(activityId: number) {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in again." } as const;
  const activity = await getActivity(activityId);
  if (!activity || !(await canOpen(user, activity))) return { error: "This activity is not available." } as const;
  return { user, activity } as const;
}

export type QuizResult = { error: string } | { score: number; total: number; results: QuestionResult[] };

export async function submitQuiz(activityId: number, answers: unknown): Promise<QuizResult> {
  const r = await openActivity(activityId);
  if ("error" in r) return { error: r.error! };
  if (r.activity.kind !== "quiz") return { error: "Not a quiz." };
  const quiz = r.activity.data as QuizData;
  const clean = cleanAnswers(quiz, answers);
  const graded = gradeQuiz(quiz, clean);
  await query("INSERT INTO attempts (user_id, activity_id, score, total, answers) VALUES ($1, $2, $3, $4, $5)", [
    r.user.id,
    activityId,
    graded.score,
    graded.total,
    JSON.stringify(clean),
  ]);
  return graded;
}

export type CheckResponse = { error: string } | { checks: CheckResult[]; passed: number; total: number };

export async function checkHtml(activityId: number, code: string): Promise<CheckResponse> {
  const r = await openActivity(activityId);
  if ("error" in r) return { error: r.error! };
  const ex = r.activity.data as ExerciseData;
  if (r.activity.kind !== "exercise" || ex.type !== "html") return { error: "Not a coding exercise." };
  if (typeof code !== "string" || code.length > 100_000) return { error: "The code is too long." };

  const checks = runRules(ex.checks, code);
  const passed = checks.filter((c) => c.ok).length;
  const total = checks.length;
  await query(
    `INSERT INTO submissions (user_id, activity_id, content, passed, total, best_passed, status)
     VALUES ($1, $2, $3, $4, $5, $4, 'checked')
     ON CONFLICT (user_id, activity_id) DO UPDATE SET
       content = EXCLUDED.content, passed = EXCLUDED.passed, total = EXCLUDED.total,
       best_passed = GREATEST(COALESCE(submissions.best_passed, 0), EXCLUDED.passed),
       attempts = submissions.attempts + 1, updated_at = now()`,
    [r.user.id, activityId, code, passed, total],
  );
  return { checks, passed, total };
}

export type WrittenState = { error?: string; ok?: boolean } | undefined;

export async function submitWritten(activityId: number, content: string): Promise<WrittenState> {
  const r = await openActivity(activityId);
  if ("error" in r) return { error: r.error };
  const ex = r.activity.data as ExerciseData;
  if (r.activity.kind !== "exercise" || ex.type !== "written") return { error: "Not a written exercise." };
  const text = String(content ?? "");
  if (!text.trim()) return { error: "Your answer is empty." };
  if (text.length > 50_000) return { error: "Your answer is too long." };
  const existing = await query<{ status: string }>(
    "SELECT status FROM submissions WHERE user_id = $1 AND activity_id = $2",
    [r.user.id, activityId],
  );
  if (existing[0]?.status === "reviewed") return { error: "Your teacher already corrected this answer." };
  await query(
    `INSERT INTO submissions (user_id, activity_id, content, status)
     VALUES ($1, $2, $3, 'pending')
     ON CONFLICT (user_id, activity_id) DO UPDATE SET
       content = EXCLUDED.content, status = 'pending', attempts = submissions.attempts + 1, updated_at = now()`,
    [r.user.id, activityId, text],
  );
  revalidatePath(`/learn/${activityId}`);
  return { ok: true };
}
