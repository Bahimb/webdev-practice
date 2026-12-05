import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { classProgress, courseStudents, getActivities, getCourse } from "@/lib/courses";
import { query } from "@/lib/db";
import { dateFmt, dayFmt } from "@/lib/site";
import { Card, EmptyState, Page, Pill, ProgressBar, scoreTone } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";

export const metadata = { title: "Students" };

export default async function Students({ params }: PageProps<"/studio/[id]/students">) {
  await requireTeacher();
  const course = await getCourse(Number((await params).id));
  if (!course) notFound();
  const [students, activities] = await Promise.all([courseStudents(course.id), getActivities(course.id, true)]);
  const progress = await classProgress(activities);
  const last = await query<{ user_id: number; at: Date }>(
    `SELECT user_id, MAX(at) AS at FROM (
        SELECT t.user_id, t.created_at AS at FROM attempts t JOIN activities a ON a.id = t.activity_id JOIN units u ON u.id = a.unit_id WHERE u.course_id = $1
        UNION ALL
        SELECT s.user_id, s.updated_at FROM submissions s JOIN activities a ON a.id = s.activity_id JOIN units u ON u.id = a.unit_id WHERE u.course_id = $1
      ) x GROUP BY user_id`,
    [course.id],
  );
  const lastAt = new Map(last.map((r) => [r.user_id, r.at]));

  if (!students.length)
    return (
      <Page className="!pt-2">
        <EmptyState
          icon="👋"
          title="Nobody joined yet"
          text={
            <>
              Give your class the code <code className="chip !text-base font-semibold tracking-widest">{course.join_code}</code>, or show it on the projector with{" "}
              <strong>Show to class</strong>. They sign up, type the code, and appear here.
            </>
          }
        />
      </Page>
    );

  const rows = students.map((s) => {
    const ps = activities.map((a) => progress.get(`${s.id}:${a.id}`)).filter((p) => p !== undefined);
    const scored = ps.map((p) => p.pct).filter((x): x is number => typeof x === "number");
    return {
      s,
      done: ps.length,
      avg: scored.length ? Math.round(scored.reduce((t, x) => t + x, 0) / scored.length) : null,
      last: lastAt.get(s.id),
    };
  });

  return (
    <Page className="!pt-2">
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <p className="text-sm text-muted mr-auto">
          {students.length} student{students.length === 1 ? "" : "s"} · progress counts the {activities.length} published activit{activities.length === 1 ? "y" : "ies"}.
        </p>
        <div className="flex items-center gap-1 text-sm text-muted">
          Copy all emails
          <CopyButton text={students.map((s) => s.email).join(", ")} label="Copy" />
        </div>
      </div>
      <Card className="overflow-hidden">
        <div className="hidden md:grid grid-cols-[1.4fr_1fr_120px_90px_130px] gap-4 px-5 py-2.5 text-xs font-medium uppercase tracking-wider text-muted border-b border-line bg-paper/50">
          <span>Student</span>
          <span>Progress</span>
          <span>Average</span>
          <span>Joined</span>
          <span>Last active</span>
        </div>
        <ul className="divide-y divide-line">
          {rows.map(({ s, done, avg, last }) => (
            <li key={s.id}>
              <Link
                href={`/studio/${course.id}/students/${s.id}`}
                className="grid grid-cols-[1fr_auto] md:grid-cols-[1.4fr_1fr_120px_90px_130px] gap-x-4 gap-y-2 items-center px-5 py-3 hover:bg-paper/60"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 shrink-0 rounded-full bg-c-soft text-c-ink grid place-items-center text-sm font-semibold">
                    {s.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium truncate">{s.name}</span>
                    <span className="block text-xs text-muted truncate">{s.email}</span>
                  </span>
                </span>
                <span className="md:hidden">{avg === null ? <span className="text-muted text-sm">–</span> : <Pill tone={scoreTone(avg)}>{avg}%</Pill>}</span>
                <span className="col-span-2 md:col-span-1 flex items-center gap-3">
                  <ProgressBar value={activities.length ? (done / activities.length) * 100 : 0} className="flex-1" />
                  <span className="text-xs text-muted tabular-nums w-12 text-right">
                    {done}/{activities.length}
                  </span>
                </span>
                <span className="hidden md:block">{avg === null ? <span className="text-muted text-sm">–</span> : <Pill tone={scoreTone(avg)}>{avg}%</Pill>}</span>
                <span className="hidden md:block text-sm text-muted">{dayFmt.format(new Date(s.joined_at))}</span>
                <span className="hidden md:block text-sm text-muted">{last ? dateFmt.format(new Date(last)) : "Never"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  );
}
