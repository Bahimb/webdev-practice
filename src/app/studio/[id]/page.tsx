import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { getActivities, getCourse, getUnits } from "@/lib/courses";
import { query } from "@/lib/db";
import {
  addActivity,
  addUnit,
  deleteActivity,
  deleteUnit,
  duplicateActivity,
  moveActivity,
  moveUnit,
  setPublished,
} from "@/app/actions/studio";
import { ActionButton } from "@/components/action-button";
import { activityMeta, activityType } from "@/components/activity-meta";
import { ActivityGlyph, Card, EmptyState, Page, Pill, btn, scoreTone } from "@/components/ui";
import { UnitTitle } from "./unit-title";

export async function generateMetadata({ params }: PageProps<"/studio/[id]">) {
  const c = await getCourse(Number((await params).id));
  return { title: c ? `${c.title} · Studio` : "Studio" };
}

const iconBtn = "w-8 h-8 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-paper-2 disabled:opacity-30";

export default async function CourseContent({ params }: PageProps<"/studio/[id]">) {
  await requireTeacher();
  const course = await getCourse(Number((await params).id));
  if (!course) notFound();
  const [units, activities] = await Promise.all([getUnits(course.id), getActivities(course.id)]);
  const ids = activities.map((a) => a.id);
  const [stats, pending] = await Promise.all([
    query<{ activity_id: number; n: number; avg: number | null }>(
      `SELECT activity_id, COUNT(*)::int AS n, ROUND(AVG(pct))::int AS avg FROM (
          SELECT activity_id, user_id, MAX(score * 100.0 / NULLIF(total, 0)) AS pct
            FROM attempts WHERE activity_id = ANY($1) GROUP BY activity_id, user_id
          UNION ALL
          SELECT activity_id, user_id, best_passed * 100.0 / NULLIF(total, 0)
            FROM submissions WHERE activity_id = ANY($1)
        ) x GROUP BY activity_id`,
      [ids],
    ),
    query<{ activity_id: number; n: number }>(
      "SELECT activity_id, COUNT(*)::int AS n FROM submissions WHERE status = 'pending' AND activity_id = ANY($1) GROUP BY activity_id",
      [ids],
    ),
  ]);
  const statOf = new Map(stats.map((s) => [s.activity_id, s]));
  const pendingOf = new Map(pending.map((s) => [s.activity_id, s.n]));
  const hasPublished = units.some((u) => u.published);

  return (
    <Page className="!pt-2">
      {!hasPublished && units.length > 0 && (
        <div className="mb-6 rounded-2xl border border-warn/20 bg-warn-soft px-5 py-4 text-sm text-warn flex flex-wrap items-center gap-x-2">
          <strong className="font-semibold">Students can&apos;t see anything yet.</strong>
          <span>Publish a session when you want your class to practise it.</span>
        </div>
      )}

      {units.length === 0 ? (
        <EmptyState
          icon="🗂️"
          title="No sessions yet"
          text="Sessions group activities, like the lessons of your course. Add one to start."
          action={
            <ActionButton action={addUnit.bind(null, course.id)} className={btn("primary")}>
              + Add a session
            </ActionButton>
          }
        />
      ) : (
        <ol className="space-y-5">
          {units.map((u, ui) => {
            const acts = activities.filter((a) => a.unit_id === u.id);
            return (
              <li key={u.id}>
                <Card className={`overflow-hidden ${u.published ? "" : "border-dashed"}`}>
                  <div className={`flex flex-wrap items-center gap-3 px-4 sm:px-5 py-4 ${u.published ? "bg-surface" : "bg-paper/60"}`}>
                    <span
                      className={`w-9 h-9 shrink-0 grid place-items-center rounded-xl font-display font-semibold ${
                        u.published ? "bg-c text-white" : "bg-paper-2 text-muted"
                      }`}
                    >
                      {ui + 1}
                    </span>
                    <UnitTitle unitId={u.id} index={ui} title={u.title} titleTr={u.title_tr} />
                    <div className="flex items-center gap-1 ml-auto">
                      <ActionButton
                        action={setPublished.bind(null, u.id, !u.published)}
                        className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                          u.published
                            ? "bg-good-soft text-good border-good/20 hover:bg-surface"
                            : "bg-surface text-ink-2 border-line-2 hover:border-ink"
                        }`}
                        title={u.published ? "Visible to students. Click to hide it." : "Hidden from students. Click to publish."}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${u.published ? "bg-good" : "bg-line-2"}`} />
                        {u.published ? "Published" : "Draft · Publish"}
                      </ActionButton>
                      <ActionButton action={moveUnit.bind(null, u.id, -1)} className={iconBtn} title="Move up">
                        ↑
                      </ActionButton>
                      <ActionButton action={moveUnit.bind(null, u.id, 1)} className={iconBtn} title="Move down">
                        ↓
                      </ActionButton>
                      <ActionButton
                        action={deleteUnit.bind(null, u.id)}
                        className={`${iconBtn} hover:!text-bad hover:!bg-bad-soft`}
                        title="Delete session"
                        confirm={`Delete "${u.title}" with its ${acts.length} activit${acts.length === 1 ? "y" : "ies"} and all student results for them? This can't be undone.`}
                      >
                        ✕
                      </ActionButton>
                    </div>
                  </div>

                  {acts.length > 0 && (
                    <ul className="divide-y divide-line border-t border-line">
                      {acts.map((a) => {
                        const st = statOf.get(a.id);
                        const pend = pendingOf.get(a.id) ?? 0;
                        const t = activityType(a);
                        return (
                          <li key={a.id} className="group relative flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-paper/50">
                            <ActivityGlyph kind={t} />
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/studio/${course.id}/activities/${a.id}`}
                                className="font-medium hover:underline underline-offset-2 decoration-line-2 after:absolute after:inset-0"
                              >
                                {a.title}
                              </Link>
                              <div className="text-xs text-muted flex flex-wrap gap-x-2">
                                <span>{activityMeta(a)}</span>
                                {a.title_tr && <span dir="auto">· {a.title_tr}</span>}
                              </div>
                            </div>
                            <div className="hidden sm:flex items-center gap-2 text-xs">
                              {pend > 0 && (
                                <Link href="/studio/review" className="relative z-10">
                                  <Pill tone="bad">{pend} to review</Pill>
                                </Link>
                              )}
                              {st ? (
                                <span className="flex items-center gap-2 text-muted">
                                  {st.n} student{st.n === 1 ? "" : "s"}
                                  {st.avg !== null && <Pill tone={scoreTone(st.avg)}>avg {st.avg}%</Pill>}
                                </span>
                              ) : (
                                <span className="text-muted/70">No tries yet</span>
                              )}
                            </div>
                            <div className="relative z-10 hidden sm:flex items-center sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                              <ActionButton action={moveActivity.bind(null, a.id, -1)} className={iconBtn} title="Move up">
                                ↑
                              </ActionButton>
                              <ActionButton action={moveActivity.bind(null, a.id, 1)} className={iconBtn} title="Move down">
                                ↓
                              </ActionButton>
                              <ActionButton action={duplicateActivity.bind(null, a.id)} className={iconBtn} title="Duplicate">
                                ⧉
                              </ActionButton>
                              <ActionButton
                                action={deleteActivity.bind(null, a.id)}
                                className={`${iconBtn} hover:!text-bad hover:!bg-bad-soft`}
                                title="Delete"
                                confirm={`Delete "${a.title}" and all student results for it? This can't be undone.`}
                              >
                                ✕
                              </ActionButton>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 py-3 border-t border-line bg-paper/40">
                    <span className="text-xs text-muted mr-1">{acts.length === 0 ? "Empty session. Add:" : "Add:"}</span>
                    <ActionButton action={addActivity.bind(null, u.id, "quiz")} className={btn("secondary", "sm")} pendingLabel="Creating…">
                      <span className="font-semibold text-c-ink">?</span> Quiz
                    </ActionButton>
                    <ActionButton action={addActivity.bind(null, u.id, "html")} className={btn("secondary", "sm")} pendingLabel="Creating…">
                      <span className="font-code text-[11px] font-semibold text-c-ink">&lt;/&gt;</span> Coding exercise
                    </ActionButton>
                    <ActionButton action={addActivity.bind(null, u.id, "written")} className={btn("secondary", "sm")} pendingLabel="Creating…">
                      <span className="text-c-ink">✎</span> Written exercise
                    </ActionButton>
                  </div>
                </Card>
              </li>
            );
          })}
          <li>
            <ActionButton
              action={addUnit.bind(null, course.id)}
              className="w-full rounded-2xl border-2 border-dashed border-line-2 py-5 text-muted hover:text-ink hover:border-ink transition-colors font-medium"
              pendingLabel="Adding…"
            >
              + Add a session
            </ActionButton>
          </li>
        </ol>
      )}
    </Page>
  );
}
