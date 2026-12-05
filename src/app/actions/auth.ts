"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { createSession, destroySession, isTeacherEmail, requireTeacher } from "@/lib/auth";

export type FormState = { error?: string; ok?: string } | undefined;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Only allow going back to a page of this site. */
function safeNext(v: FormDataEntryValue | null, email: string) {
  const next = String(v ?? "");
  if (next.startsWith("/") && !next.startsWith("//")) return next;
  return isTeacherEmail(email) ? "/studio" : "/home";
}

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (name.length < 2) return { error: "Write your full name." };
  if (name.length > 80) return { error: "This name is too long." };
  if (!EMAIL_RE.test(email)) return { error: "This email is not valid." };
  if (password.length < 6) return { error: "The password needs at least 6 characters." };

  const existing = await query("SELECT 1 FROM users WHERE email = $1", [email]);
  if (existing.length > 0) return { error: "This email already has an account. Log in instead." };

  const hash = await bcrypt.hash(password, 10);
  const rows = await query<{ id: number }>(
    "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id",
    [name, email, hash],
  );
  await createSession(rows[0].id);
  redirect(safeNext(formData.get("next"), email));
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const rows = await query<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE email = $1",
    [email],
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return { error: "Wrong email or password." };
  }
  await createSession(user.id);
  redirect(safeNext(formData.get("next"), email));
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

/** Teacher only: give a student a new password (students forget them). */
export async function resetStudentPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireTeacher();
  const studentId = Number(formData.get("studentId"));
  const password = String(formData.get("password") ?? "");
  if (!Number.isInteger(studentId)) return { error: "Unknown student." };
  if (password.length < 6) return { error: "At least 6 characters." };
  const hash = await bcrypt.hash(password, 10);
  await query("UPDATE users SET password_hash = $1 WHERE id = $2", [hash, studentId]);
  await query("DELETE FROM sessions WHERE user_id = $1", [studentId]);
  return { ok: "Password changed. Give the new one to the student." };
}
