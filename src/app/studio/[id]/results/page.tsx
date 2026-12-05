import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { classProgress, courseStudents, getActivities, getCourse, getUnits, type ActivityProgress } from "@/lib/courses";
import { activityType } from "@/components/activity-meta";
import { EmptyState, Page, Pill, btn, scoreTone } from "@/components/ui";

export const metadata = { title: "Results" };

const cellTone = {
  good: "bg-good text-white",
  warn: "bg-[#e9b949] text-ink",
  bad: "bg-bad/85 text-white",
  neutral: "bg-paper-2 text-muted",
};

function Cell({ p, href, title }: { p?: ActivityProgress; href: string; title: string }) {
  if (!p) return <span className="block w-11 h-8 rounded-md bg-paper/70 border border-dashed border-line" title={`${title}: not started`} />;
  if (p.pending)
    return (
      <Link href={href} className="grid place-items-center w-11 h-8 rounded-md border-2 border-ink/70 text-[11px] font-semibold hover:bg-ink hover:text-white" title={`${title}: to review`}>
        ✎
      </Link>
    );
  return (
    <Link href={href} className={`grid place-items-center w-11 h-8 rounded-md text-[11px] font-semibold tabular-nums hover:ring-2 hover:ring-ink/40 ${cellTone[scoreTone(p.pct)]}`} title={`${title}: ${p.label}`}>
      {p.pct}
    </Link>
  );
}

export default async function CourseResults({ params }: PageProps<"/studio/[id]/results">) {
  await requireTeacher();
  const course = await getCourse(Number((await params).id));
  if (!course) notFound();
  const [units, activities, students] = await Promise.all([getUnits(course.id), getActivities(course.id), courseStudents(course.id)]);
  const progress = await classProgress(activities);
  const base = `/studio/${course.id}`;

  if (!students.length || !activities.length)
    return (
      <Page className="!pt-2">
        <EmptyState
          icon="📊"
          title={!students.length ? "No students yet" : "No activities yet"}
          text={!students.length ? `Students join with the code ${course.join_code}. Their results will fill this table.` : "Add quizzes and exercises in Content."}
        />
      </Page>
    );

  const groups = units.map((u, ui) => ({ u, ui, acts: activities.filter((a) => a.unit_id === u.id) })).filter((g) => g.acts.length);
  const avgOf = (vals: (number | null | undefined)[]) => {
    const v = vals.filter((x): x is number => typeof x === "number");
    return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null;
  };
  const studentAvg = new Map(students.map((s) => [s.id, avgOf(activities.map((a) => progress.get(`${s.id}:${a.id}`)?.pct))]));
  const studentDone = new Map(students.map((s) => [s.id, activities.filter((a) => progress.has(`${s.id}:${a.id}`)).length]));

  return (
    <Page wide className="!pt-2">
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <p className="text-sm text-muted mr-auto max-w-2xl">
          Best score of each student, in %. Click a cell to see the student&apos;s work. Columns are numbered by session: <strong className="text-ink-2">2.3</strong> is the third
          activity of session 2.
        </p>
        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-good" /> 80+
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#e9b949]" /> 50–79
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-bad/85" /> under 50
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded border-2 border-ink/70" /> to review
          </span>
        </div>
        <a href={`${base}/results/csv`} className={btn("secondary", "sm")} download>
          ↓ Download CSV
        </a>
      </div>

      <div className="bg-surface border border-line rounded-2xl shadow-card overflow-auto max-h-[75vh]">
        <table className="border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 top-0 z-30 bg-surface border-b border-r border-line" rowSpan={2} />
              <th className="sticky top-0 z-20 bg-surface border-b border-line px-3 text-xs font-medium text-muted" rowSpan={2}>
                Avg
              </th>
              {groups.map((g) => (
                <th key={g.u.id} colSpan={g.acts.length} className="sticky top-0 z-20 bg-surface border-b border-l border-line px-2 py-2 text-left text-xs font-semibold" title={g.u.title}>
                  <span className="flex items-center gap-1.5 max-w-[calc(3.25rem*var(--n))] truncate" style={{ "--n": Math.max(g.acts.length, 2) } as React.CSSProperties}>
                    <span className="text-muted">S{g.ui + 1}</span> <span className="truncate">{g.u.title}</span>
                    {!g.u.published && <Pill className="!px-1.5 !py-0 !text-[10px]">draft</Pill>}
                  </span>
                </th>
              ))}
            </tr>
            <tr>
              {groups.flatMap((g) =>
                g.acts.map((a, ai) => {
                  const t = activityType(a);
                  return (
                    <th key={a.id} className={`sticky top-[33px] z-20 bg-surface border-b border-line px-1 py-1.5 font-normal ${ai === 0 ? "border-l" : ""}`}>
                      <Link href={`${base}/activities/${a.id}/results`} title={a.title} className="block w-11 text-center rounded-md hover:bg-paper-2 py-0.5">
                        <span className="block text-[10px] text-muted leading-none">{{ quiz: "?", html: "</>", written: "✎" }[t]}</span>
                        <span className="text-xs font-semibold tabular-nums">
                          {g.ui + 1}.{ai + 1}
                        </span>
                      </Link>
                    </th>
                  );
                }),
              )}
            </tr>
          </thead>
          <tbody>
            {students.map((s) => {
              const avg = studentAvg.get(s.id) ?? null;
              return (
                <tr key={s.id} className="group">
                  <th scope="row" className="sticky left-0 z-10 bg-surface group-hover:bg-paper border-b border-r border-line px-4 py-1.5 text-left font-medium whitespace-nowrap">
                    <Link href={`${base}/students/${s.id}`} className="hover:underline underline-offset-2 block max-w-52 truncate">
                      {s.name}
                    </Link>
                    <span className="block text-[11px] font-normal text-muted">
                      {studentDone.get(s.id)}/{activities.length} done
                    </span>
                  </th>
                  <td className="border-b border-line px-3 text-center group-hover:bg-paper">
                    {avg === null ? <span className="text-muted">–</span> : <Pill tone={scoreTone(avg)}>{avg}%</Pill>}
                  </td>
                  {groups.flatMap((g) =>
                    g.acts.map((a, ai) => {
                      const t = activityType(a);
                      const href = t === "written" ? `/studio/review/${a.id}/${s.id}` : `${base}/students/${s.id}?a=${a.id}`;
                      return (
                        <td key={a.id} className={`border-b border-line px-1 py-1 group-hover:bg-paper ${ai === 0 ? "border-l" : ""}`}>
                          <Cell p={progress.get(`${s.id}:${a.id}`)} href={href} title={a.title} />
                        </td>
                      );
                    }),
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th className="sticky left-0 bottom-0 z-20 bg-paper border-r border-line px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-muted">Class average</th>
              <td className="sticky bottom-0 bg-paper" />
              {groups.flatMap((g) =>
                g.acts.map((a, ai) => {
                  const v = avgOf(students.map((s) => progress.get(`${s.id}:${a.id}`)?.pct));
                  const n = students.filter((s) => progress.has(`${s.id}:${a.id}`)).length;
                  return (
                    <td key={a.id} className={`sticky bottom-0 bg-paper px-1 py-2 text-center ${ai === 0 ? "border-l border-line" : ""}`} title={`${n} of ${students.length} students`}>
                      <span className={`text-xs font-semibold tabular-nums ${v === null ? "text-muted" : { good: "text-good", warn: "text-warn", bad: "text-bad", neutral: "" }[scoreTone(v)]}`}>
                        {v === null ? "–" : v}
                      </span>
                      <span className="block text-[10px] text-muted">{n}/{students.length}</span>
                    </td>
                  );
                }),
              )}
            </tr>
          </tfoot>
        </table>
      </div>
    </Page>
  );
}
