import { getCurrentUser } from "@/lib/auth";
import { classProgress, courseStudents, getActivities, getCourse, getUnits } from "@/lib/courses";

const cell = (v: unknown) => {
  const s = String(v ?? "");
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** All results of a course as a spreadsheet (opens in Excel / Google Sheets). */
export async function GET(_req: Request, ctx: RouteContext<"/studio/[id]/results/csv">) {
  const user = await getCurrentUser();
  if (!user?.isTeacher) return new Response("Not allowed", { status: 403 });
  const course = await getCourse(Number((await ctx.params).id));
  if (!course) return new Response("Not found", { status: 404 });
  const [units, activities, students] = await Promise.all([getUnits(course.id), getActivities(course.id), courseStudents(course.id)]);
  const progress = await classProgress(activities);
  const unitNo = new Map(units.map((u, i) => [u.id, i + 1]));

  const header = ["Name", "Email", "Average %", ...activities.map((a) => `S${unitNo.get(a.unit_id)} · ${a.title} (%)`)];
  const rows = students.map((s) => {
    const pcts = activities.map((a) => progress.get(`${s.id}:${a.id}`));
    const nums = pcts.map((p) => p?.pct).filter((x): x is number => typeof x === "number");
    const avg = nums.length ? Math.round(nums.reduce((t, x) => t + x, 0) / nums.length) : "";
    return [s.name, s.email, avg, ...pcts.map((p) => (p ? (p.pending ? "to review" : p.pct) : ""))];
  });

  // BOM so Excel reads accents and Arabic correctly
  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const slug = course.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "course";
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-results.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
