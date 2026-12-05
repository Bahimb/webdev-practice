import "server-only";
import { randomInt } from "node:crypto";
import { query } from "./db";
import type { ActivityKind, CourseColor, CourseFile, ExerciseData, QuizData } from "./types";

export type Course = {
  id: number;
  title: string;
  title_tr: string | null;
  description: string;
  color: CourseColor;
  icon: string;
  join_code: string;
  archived: boolean;
  created_at: Date;
};

export type Unit = {
  id: number;
  course_id: number;
  position: number;
  title: string;
  title_tr: string | null;
  published: boolean;
};

export type Activity = {
  id: number;
  unit_id: number;
  position: number;
  kind: ActivityKind;
  title: string;
  title_tr: string | null;
  data: QuizData | ExerciseData;
  updated_at: Date;
};

const COURSE_COLS = "id, title, title_tr, description, color, icon, join_code, archived, created_at";

// ───────────── Join codes ─────────────

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I

export async function newJoinCode(): Promise<string> {
  for (;;) {
    const code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
    const taken = await query("SELECT 1 FROM courses WHERE join_code = $1", [code]);
    if (!taken.length) return code;
  }
}

// ───────────── Courses ─────────────

export async function listCourses(includeArchived = true) {
  return query<Course & { students: number; units: number; activities: number }>(
    `SELECT ${COURSE_COLS.split(", ").map((c) => "c." + c).join(", ")},
            (SELECT COUNT(*)::int FROM enrollments e WHERE e.course_id = c.id) AS students,
            (SELECT COUNT(*)::int FROM units u WHERE u.course_id = c.id) AS units,
            (SELECT COUNT(*)::int FROM activities a JOIN units u ON u.id = a.unit_id WHERE u.course_id = c.id) AS activities
       FROM courses c
      ${includeArchived ? "" : "WHERE NOT c.archived"}
      ORDER BY c.archived, c.created_at DESC`,
  );
}

export async function getCourse(id: number) {
  if (!Number.isInteger(id)) return null;
  const rows = await query<Course>(`SELECT ${COURSE_COLS} FROM courses WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function getCourseByCode(code: string) {
  const rows = await query<Course>(`SELECT ${COURSE_COLS} FROM courses WHERE join_code = $1 AND NOT archived`, [
    code.trim().toUpperCase(),
  ]);
  return rows[0] ?? null;
}

export async function getUnits(courseId: number, onlyPublished = false) {
  return query<Unit>(
    `SELECT id, course_id, position, title, title_tr, published FROM units
      WHERE course_id = $1 ${onlyPublished ? "AND published" : ""}
      ORDER BY position, id`,
    [courseId],
  );
}

export async function getActivities(courseId: number, onlyPublished = false) {
  return query<Activity>(
    `SELECT a.id, a.unit_id, a.position, a.kind, a.title, a.title_tr, a.data, a.updated_at
       FROM activities a JOIN units u ON u.id = a.unit_id
      WHERE u.course_id = $1 ${onlyPublished ? "AND u.published" : ""}
      ORDER BY u.position, u.id, a.position, a.id`,
    [courseId],
  );
}

/** An activity with its course, or null. */
export async function getActivity(id: number) {
  if (!Number.isInteger(id)) return null;
  const rows = await query<Activity & { course_id: number; unit_title: string; unit_published: boolean }>(
    `SELECT a.id, a.unit_id, a.position, a.kind, a.title, a.title_tr, a.data, a.updated_at,
            u.course_id, u.title AS unit_title, u.published AS unit_published
       FROM activities a JOIN units u ON u.id = a.unit_id WHERE a.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

// ───────────── Enrollment ─────────────

export async function isEnrolled(userId: number, courseId: number) {
  const rows = await query("SELECT 1 FROM enrollments WHERE user_id = $1 AND course_id = $2", [userId, courseId]);
  return rows.length > 0;
}

export async function myCourses(userId: number) {
  return query<Course>(
    `SELECT ${COURSE_COLS.split(", ").map((c) => "c." + c).join(", ")}
       FROM courses c JOIN enrollments e ON e.course_id = c.id
      WHERE e.user_id = $1 AND NOT c.archived
      ORDER BY e.joined_at DESC`,
    [userId],
  );
}

// ───────────── Progress ─────────────

export type ActivityProgress = {
  activity_id: number;
  /** 0–100, or null if not started */
  pct: number | null;
  done: boolean;
  label: string;
  pending?: boolean;
};

type AttRow = { user_id: number; activity_id: number; best: number; total: number };
type SubRow = { user_id: number; activity_id: number; best_passed: number | null; total: number | null; status: string; points: number | null };

function buildProgress(activities: Activity[], att: AttRow[], sub: SubRow[]) {
  const map = new Map<string, ActivityProgress>();
  const byId = new Map(activities.map((a) => [a.id, a]));
  for (const r of att) {
    const pct = r.total ? Math.round((r.best / r.total) * 100) : 0;
    map.set(`${r.user_id}:${r.activity_id}`, { activity_id: r.activity_id, pct, done: true, label: `${r.best}/${r.total}` });
  }
  for (const s of sub) {
    const key = `${s.user_id}:${s.activity_id}`;
    const ex = byId.get(s.activity_id)?.data as ExerciseData | undefined;
    if (ex?.type === "written") {
      if (s.status === "reviewed") {
        const pct = Math.round(((s.points ?? 0) / ex.points) * 100);
        map.set(key, { activity_id: s.activity_id, pct, done: true, label: `${s.points}/${ex.points} pts` });
      } else {
        map.set(key, { activity_id: s.activity_id, pct: null, done: true, pending: true, label: "Sent" });
      }
    } else {
      const total = s.total ?? 0;
      const best = s.best_passed ?? 0;
      const pct = total ? Math.round((best / total) * 100) : 0;
      const done = best === total && total > 0;
      map.set(key, { activity_id: s.activity_id, pct, done, label: done ? "Done" : `${best}/${total}` });
    }
  }
  return map;
}

async function progressRows(ids: number[], userId?: number) {
  const who = userId === undefined ? "" : "AND user_id = $2";
  const args = userId === undefined ? [ids] : [ids, userId];
  return Promise.all([
    query<AttRow>(
      `SELECT user_id, activity_id, MAX(score)::int AS best, MAX(total)::int AS total
         FROM attempts WHERE activity_id = ANY($1) ${who} GROUP BY user_id, activity_id`,
      args,
    ),
    query<SubRow>(`SELECT user_id, activity_id, best_passed, total, status, points FROM submissions WHERE activity_id = ANY($1) ${who}`, args),
  ]);
}

/** Best result of one student on some activities, by activity id. */
export async function progressFor(userId: number, activities: Activity[]) {
  const out = new Map<number, ActivityProgress>();
  if (!activities.length) return out;
  const [att, sub] = await progressRows(
    activities.map((a) => a.id),
    userId,
  );
  for (const p of buildProgress(activities, att, sub).values()) out.set(p.activity_id, p);
  return out;
}

export type Student = { id: number; name: string; email: string; joined_at: Date };

export async function courseStudents(courseId: number) {
  return query<Student>(
    `SELECT u.id, u.name, u.email, e.joined_at FROM enrollments e JOIN users u ON u.id = e.user_id
      WHERE e.course_id = $1 ORDER BY lower(u.name)`,
    [courseId],
  );
}

/** Every student's best result on every activity, keyed "userId:activityId". */
export async function classProgress(activities: Activity[]) {
  if (!activities.length) return new Map<string, ActivityProgress>();
  const [att, sub] = await progressRows(activities.map((a) => a.id));
  return buildProgress(activities, att, sub);
}

// ───────────── Import / export ─────────────

export async function importCourse(file: CourseFile) {
  const code = await newJoinCode();
  const [course] = await query<{ id: number }>(
    `INSERT INTO courses (title, title_tr, description, color, icon, join_code)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [file.title, file.title_tr ?? null, file.description ?? "", file.color ?? "teal", file.icon ?? "📘", code],
  );
  let up = 0;
  for (const u of file.units) {
    const [unit] = await query<{ id: number }>(
      "INSERT INTO units (course_id, position, title, title_tr, published) VALUES ($1, $2, $3, $4, $5) RETURNING id",
      [course.id, up++, u.title, u.title_tr ?? null, u.published ?? false],
    );
    let ap = 0;
    for (const a of u.activities) {
      await query(
        "INSERT INTO activities (unit_id, position, kind, title, title_tr, data) VALUES ($1, $2, $3, $4, $5, $6)",
        [unit.id, ap++, a.kind, a.title, a.title_tr ?? null, JSON.stringify(a.data)],
      );
    }
  }
  return course.id;
}

export async function exportCourse(courseId: number): Promise<CourseFile | null> {
  const course = await getCourse(courseId);
  if (!course) return null;
  const [units, acts] = await Promise.all([getUnits(courseId), getActivities(courseId)]);
  return {
    format: "course-v1",
    title: course.title,
    title_tr: course.title_tr ?? undefined,
    description: course.description,
    color: course.color,
    icon: course.icon,
    units: units.map((u) => ({
      title: u.title,
      title_tr: u.title_tr ?? undefined,
      published: u.published,
      activities: acts
        .filter((a) => a.unit_id === u.id)
        .map((a) =>
          a.kind === "quiz"
            ? { kind: "quiz" as const, title: a.title, title_tr: a.title_tr ?? undefined, data: a.data as QuizData }
            : { kind: "exercise" as const, title: a.title, title_tr: a.title_tr ?? undefined, data: a.data as ExerciseData },
        ),
    })),
  };
}
