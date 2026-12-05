import type { Metadata } from "next";
import Link from "next/link";
import { courseForUser } from "@/lib/access";
import { getActivities, getCourse, getUnits, progressFor } from "@/lib/courses";
import { courseVars } from "@/lib/site";
import { activityMeta, activityType } from "@/components/activity-meta";
import { ActivityGlyph, Card, CourseIcon, EmptyState, Page, Pill, ProgressBar, btn, scoreTone } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/courses/[id]">): Promise<Metadata> {
  const c = await getCourse(Number((await params).id));
  return { title: c?.title ?? "Course" };
}

export default async function CoursePage({ params }: PageProps<"/courses/[id]">) {
  const { user, course } = await courseForUser(Number((await params).id));
  const preview = user.isTeacher;
  const [units, acts] = await Promise.all([getUnits(course.id, !preview), getActivities(course.id, !preview)]);
  const prog = await progressFor(user.id, acts);
  const visible = acts.filter((a) => units.find((u) => u.id === a.unit_id)?.published || preview);
  const publishedActs = acts.filter((a) => units.find((u) => u.id === a.unit_id)?.published);
  const done = publishedActs.filter((a) => prog.get(a.id)?.done).length;
  const pct = publishedActs.length ? Math.round((done / publishedActs.length) * 100) : 0;
  const next = publishedActs.find((a) => !prog.get(a.id)?.done);

  return (
    <div style={courseVars(course.color)}>
      {/* Banner */}
      <div className="bg-c-soft border-b border-c/10 relative overflow-hidden">
        <div className="absolute inset-0 dots opacity-60" aria-hidden />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <Link href="/home" className="inline-flex items-center gap-1.5 text-sm text-c-ink/70 hover:text-c-ink mb-5">
            <span aria-hidden>←</span> My courses
          </Link>
          <div className="flex flex-wrap items-end gap-6 justify-between">
            <div className="flex items-start gap-4 min-w-0">
              <CourseIcon icon={course.icon} size="lg" />
              <div className="min-w-0">
                <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-c-ink leading-[1.05]">{course.title}</h1>
                {course.title_tr && (
                  <p dir="auto" className="text-c-ink/70 text-lg mt-1">
                    {course.title_tr}
                  </p>
                )}
                {course.description && <p className="text-c-ink/80 mt-3 max-w-2xl">{course.description}</p>}
              </div>
            </div>
            <div className="w-full sm:w-72 bg-surface/80 backdrop-blur rounded-2xl p-4 border border-c/10">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-sm text-muted">Your progress</span>
                <span className="font-display text-2xl font-semibold tabular-nums">{pct}%</span>
              </div>
              <ProgressBar value={pct} />
              {next ? (
                <Link href={`/learn/${next.id}`} className={`${btn("course")} w-full mt-4`}>
                  {done === 0 ? "Start" : "Continue"} →
                </Link>
              ) : publishedActs.length > 0 ? (
                <p className="text-sm text-good font-medium mt-3">Everything is done. Well done! 🎉</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <Page className="!pt-8">
        {preview && (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-line-2 px-4 py-3 text-sm">
            <Pill tone="ink">Student view</Pill>
            <span className="text-muted">Hidden sessions are shown to you, not to students.</span>
            <Link href={`/studio/${course.id}`} className="ml-auto font-medium underline underline-offset-4 decoration-marker decoration-2">
              Edit in the Studio
            </Link>
          </div>
        )}

        {units.length === 0 ? (
          <EmptyState icon="🗓️" title="Nothing here yet" text="Your teacher will add the first session soon. Come back after the next class." />
        ) : (
          <ol className="space-y-5">
            {units.map((u, ui) => {
              const ua = visible.filter((a) => a.unit_id === u.id);
              const udone = ua.filter((a) => prog.get(a.id)?.done).length;
              return (
                <li key={u.id}>
                  <Card className="overflow-hidden">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 sm:px-6 py-4 border-b border-line">
                      <span className="font-display text-sm font-semibold bg-ink text-white rounded-lg w-8 h-8 grid place-items-center shrink-0">
                        {ui + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display text-lg font-semibold leading-snug">{u.title}</h2>
                        {u.title_tr && (
                          <p dir="auto" className="text-sm text-muted">
                            {u.title_tr}
                          </p>
                        )}
                      </div>
                      {!u.published && <Pill tone="warn">Hidden from students</Pill>}
                      <span className="text-sm text-muted tabular-nums">
                        {udone}/{ua.length}
                      </span>
                    </div>
                    {ua.length === 0 ? (
                      <p className="px-6 py-5 text-sm text-muted">No activity in this session yet.</p>
                    ) : (
                      <ul className="divide-y divide-line">
                        {ua.map((a) => {
                          const p = prog.get(a.id);
                          const type = activityType(a);
                          return (
                            <li key={a.id}>
                              <Link
                                href={`/learn/${a.id}`}
                                className="group flex items-center gap-4 px-5 sm:px-6 py-3.5 hover:bg-paper/70 transition-colors"
                              >
                                <ActivityGlyph kind={type} done={p?.done && !p.pending && (p.pct ?? 0) >= 50} />
                                <div className="min-w-0 flex-1">
                                  <div className="font-medium leading-snug">{a.title}</div>
                                  <div className="text-xs text-muted mt-0.5 flex flex-wrap gap-x-2">
                                    <span>{activityMeta(a)}</span>
                                    {a.title_tr && (
                                      <span dir="auto" className="before:content-['·'] before:mr-2">
                                        {a.title_tr}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {p ? (
                                  p.pending ? (
                                    <Pill tone="warn">Waiting for review</Pill>
                                  ) : (
                                    <Pill tone={scoreTone(p.pct)}>{p.done && type === "html" ? "Done ✓" : p.label}</Pill>
                                  )
                                ) : (
                                  <span className="text-sm font-medium text-c-ink opacity-0 group-hover:opacity-100 transition-opacity hidden sm:inline">
                                    Start
                                  </span>
                                )}
                                <span className="text-muted group-hover:text-ink group-hover:translate-x-0.5 transition-transform" aria-hidden>
                                  →
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </Card>
                </li>
              );
            })}
          </ol>
        )}
      </Page>
    </div>
  );
}
