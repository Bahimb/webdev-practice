"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireTeacher } from "@/lib/auth";
import { getActivity, getCourse, importCourse, newJoinCode } from "@/lib/courses";
import { runRules, type CheckResult } from "@/lib/rules";
import { cleanColor, cleanCourseFile, cleanExercise, cleanQuiz, cleanRule } from "@/lib/validate";
import type { ExerciseData, QuizData, Rule } from "@/lib/types";

export type ActionState = { error?: string; ok?: string } | undefined;

const s = (v: FormDataEntryValue | null, max = 300) => String(v ?? "").trim().slice(0, max);
const refresh = () => revalidatePath("/", "layout");

// ───────────── Courses ─────────────

export async function createCourse(_p: ActionState, fd: FormData): Promise<ActionState> {
  await requireTeacher();
  const title = s(fd.get("title"), 120);
  if (!title) return { error: "Give the course a title." };
  const code = await newJoinCode();
  const [c] = await query<{ id: number }>(
    `INSERT INTO courses (title, title_tr, description, color, icon, join_code)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [title, s(fd.get("title_tr"), 120) || null, s(fd.get("description"), 1000), cleanColor(fd.get("color")), s(fd.get("icon"), 16) || "📘", code],
  );
  await query("INSERT INTO units (course_id, position, title) VALUES ($1, 0, 'Session 1')", [c.id]);
  refresh();
  redirect(`/studio/${c.id}`);
}

export async function updateCourse(courseId: number, _p: ActionState, fd: FormData): Promise<ActionState> {
  await requireTeacher();
  const title = s(fd.get("title"), 120);
  if (!title) return { error: "The title can't be empty." };
  await query(
    "UPDATE courses SET title = $1, title_tr = $2, description = $3, color = $4, icon = $5 WHERE id = $6",
    [title, s(fd.get("title_tr"), 120) || null, s(fd.get("description"), 1000), cleanColor(fd.get("color")), s(fd.get("icon"), 16) || "📘", courseId],
  );
  refresh();
  return { ok: "Saved." };
}

export async function newCode(courseId: number) {
  await requireTeacher();
  await query("UPDATE courses SET join_code = $1 WHERE id = $2", [await newJoinCode(), courseId]);
  refresh();
}

export async function setArchived(courseId: number, archived: boolean) {
  await requireTeacher();
  await query("UPDATE courses SET archived = $1 WHERE id = $2", [archived, courseId]);
  refresh();
}

export async function deleteCourse(courseId: number, _p: ActionState, fd: FormData): Promise<ActionState> {
  await requireTeacher();
  const c = await getCourse(courseId);
  if (!c) return { error: "Course not found." };
  if (s(fd.get("confirm"), 200) !== c.title) return { error: `Type the exact title "${c.title}" to confirm.` };
  await query("DELETE FROM courses WHERE id = $1", [courseId]);
  refresh();
  redirect("/studio");
}

export async function importCourseAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  await requireTeacher();
  let text = s(fd.get("json"), 5_000_000);
  const file = fd.get("file");
  if (file && typeof file === "object" && "text" in file && file.size > 0) {
    if (file.size > 5_000_000) return { error: "The file is too big (5 MB max)." };
    text = await file.text();
  }
  if (!text) return { error: "Choose a course file or paste its content." };
  let id: number;
  try {
    id = await importCourse(cleanCourseFile(JSON.parse(text)));
  } catch (e) {
    return { error: e instanceof SyntaxError ? "This is not valid JSON." : (e as Error).message };
  }
  refresh();
  redirect(`/studio/${id}`);
}

// ───────────── Sessions (units) ─────────────

export async function addUnit(courseId: number) {
  await requireTeacher();
  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM units WHERE course_id = $1", [courseId]);
  await query("INSERT INTO units (course_id, position, title) VALUES ($1, $2, $3)", [courseId, n, `Session ${n + 1}`]);
  refresh();
}

export async function renameUnit(unitId: number, _p: ActionState, fd: FormData): Promise<ActionState> {
  await requireTeacher();
  const title = s(fd.get("title"), 160);
  if (!title) return { error: "The title can't be empty." };
  await query("UPDATE units SET title = $1, title_tr = $2 WHERE id = $3", [title, s(fd.get("title_tr"), 160) || null, unitId]);
  refresh();
  return { ok: "Saved." };
}

export async function setPublished(unitId: number, published: boolean) {
  await requireTeacher();
  await query("UPDATE units SET published = $1 WHERE id = $2", [published, unitId]);
  refresh();
}

/** Swap position with the neighbour above (-1) or below (+1). */
async function move(table: "units" | "activities", parentCol: "course_id" | "unit_id", id: number, dir: -1 | 1) {
  const [row] = await query<{ parent: number }>(`SELECT ${parentCol} AS parent FROM ${table} WHERE id = $1`, [id]);
  if (!row) return;
  const siblings = await query<{ id: number }>(`SELECT id FROM ${table} WHERE ${parentCol} = $1 ORDER BY position, id`, [row.parent]);
  const i = siblings.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= siblings.length) return;
  [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
  for (const [pos, sib] of siblings.entries()) await query(`UPDATE ${table} SET position = $1 WHERE id = $2`, [pos, sib.id]);
}

export async function moveUnit(unitId: number, dir: -1 | 1) {
  await requireTeacher();
  await move("units", "course_id", unitId, dir);
  refresh();
}

export async function deleteUnit(unitId: number) {
  await requireTeacher();
  await query("DELETE FROM units WHERE id = $1", [unitId]);
  refresh();
}

// ───────────── Activities ─────────────

const EMPTY: Record<string, { kind: "quiz" | "exercise"; title: string; data: QuizData | ExerciseData }> = {
  quiz: { kind: "quiz", title: "New quiz", data: { questions: [] } },
  html: {
    kind: "exercise",
    title: "New coding exercise",
    data: {
      type: "html",
      file: "index.html",
      steps: [{ text: "" }],
      starter: '<!DOCTYPE html>\n<html lang="en">\n<head>\n    <meta charset="UTF-8">\n    <title>Page</title>\n</head>\n<body>\n\n</body>\n</html>\n',
      checks: [],
    },
  },
  written: {
    kind: "exercise",
    title: "New written exercise",
    data: { type: "written", steps: [{ text: "" }], format: "text", points: 10 },
  },
};

export async function addActivity(unitId: number, type: "quiz" | "html" | "written") {
  await requireTeacher();
  const t = EMPTY[type];
  const [unit] = await query<{ course_id: number }>("SELECT course_id FROM units WHERE id = $1", [unitId]);
  if (!unit || !t) return;
  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM activities WHERE unit_id = $1", [unitId]);
  const [a] = await query<{ id: number }>(
    "INSERT INTO activities (unit_id, position, kind, title, data) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    [unitId, n, t.kind, t.title, JSON.stringify(t.data)],
  );
  refresh();
  redirect(`/studio/${unit.course_id}/activities/${a.id}`);
}

export type SavePayload = { title: string; title_tr?: string; unit_id?: number; data: unknown };

export async function saveActivity(activityId: number, payload: SavePayload): Promise<ActionState> {
  await requireTeacher();
  const a = await getActivity(activityId);
  if (!a) return { error: "This activity doesn't exist anymore." };
  const title = String(payload.title ?? "").trim().slice(0, 160);
  if (!title) return { error: "Give it a title." };
  const data = a.kind === "quiz" ? cleanQuiz(payload.data) : cleanExercise(payload.data);
  let unitId = a.unit_id;
  if (payload.unit_id && payload.unit_id !== a.unit_id) {
    const [u] = await query<{ course_id: number }>("SELECT course_id FROM units WHERE id = $1", [payload.unit_id]);
    if (u?.course_id === a.course_id) unitId = payload.unit_id;
  }
  await query(
    "UPDATE activities SET title = $1, title_tr = $2, data = $3, unit_id = $4, updated_at = now() WHERE id = $5",
    [title, String(payload.title_tr ?? "").trim().slice(0, 160) || null, JSON.stringify(data), unitId, activityId],
  );
  refresh();
  const dropped =
    a.kind === "quiz"
      ? countOf(payload.data, "questions") - (data as QuizData).questions.length
      : (data as ExerciseData).type === "html"
        ? countOf(payload.data, "checks") - ((data as { checks: Rule[] }).checks.length)
        : 0;
  return {
    ok:
      dropped > 0
        ? `Saved. ${dropped} incomplete ${a.kind === "quiz" ? "question" : "check"}${dropped > 1 ? "s were" : " was"} left out (missing text, options or right answer).`
        : "Saved.",
  };
}

function countOf(data: unknown, key: string) {
  const v = (data as Record<string, unknown> | null)?.[key];
  return Array.isArray(v) ? v.length : 0;
}

export async function moveActivity(activityId: number, dir: -1 | 1) {
  await requireTeacher();
  await move("activities", "unit_id", activityId, dir);
  refresh();
}

export async function duplicateActivity(activityId: number) {
  await requireTeacher();
  const a = await getActivity(activityId);
  if (!a) return;
  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM activities WHERE unit_id = $1", [a.unit_id]);
  await query("INSERT INTO activities (unit_id, position, kind, title, title_tr, data) VALUES ($1, $2, $3, $4, $5, $6)", [
    a.unit_id,
    n,
    a.kind,
    `${a.title} (copy)`,
    a.title_tr,
    JSON.stringify(a.data),
  ]);
  refresh();
}

export async function deleteActivity(activityId: number) {
  await requireTeacher();
  const a = await getActivity(activityId);
  await query("DELETE FROM activities WHERE id = $1", [activityId]);
  refresh();
  if (a) redirect(`/studio/${a.course_id}`);
}

/** Lets the teacher try the checks on a sample solution, without saving anything. */
export async function testRules(rules: unknown[], code: string): Promise<CheckResult[]> {
  await requireTeacher();
  const clean = (Array.isArray(rules) ? rules : []).map((r) => cleanRule(r) ?? ({ type: "source", label: "(incomplete check)", pattern: "(?!)" } as Rule));
  return runRules(clean, String(code ?? "").slice(0, 100_000));
}

// ───────────── Students ─────────────

export async function removeStudent(courseId: number, userId: number) {
  await requireTeacher();
  await query("DELETE FROM enrollments WHERE course_id = $1 AND user_id = $2", [courseId, userId]);
  refresh();
  redirect(`/studio/${courseId}/students`);
}

export async function reviewSubmission(userId: number, activityId: number, _p: ActionState, fd: FormData): Promise<ActionState> {
  await requireTeacher();
  const a = await getActivity(activityId);
  const ex = a?.data as ExerciseData | undefined;
  if (!a || ex?.type !== "written") return { error: "Not a written exercise." };
  const points = Number(fd.get("points"));
  if (!Number.isFinite(points) || points < 0 || points > ex.points) return { error: `Points must be between 0 and ${ex.points}.` };
  await query(
    `UPDATE submissions SET status = 'reviewed', points = $1, feedback = $2, reviewed_at = now()
      WHERE user_id = $3 AND activity_id = $4`,
    [Math.round(points), s(fd.get("feedback"), 5000) || null, userId, activityId],
  );
  refresh();
  if (fd.get("then") === "next") {
    const [nx] = await query<{ user_id: number; activity_id: number }>(
      "SELECT user_id, activity_id FROM submissions WHERE status = 'pending' ORDER BY updated_at LIMIT 1",
    );
    redirect(nx ? `/studio/review/${nx.activity_id}/${nx.user_id}` : "/studio/review");
  }
  return { ok: "Saved. The student can see it now." };
}
