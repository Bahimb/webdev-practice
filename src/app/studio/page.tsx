import type { Metadata } from "next";
import Link from "next/link";
import { requireTeacher } from "@/lib/auth";
import { listCourses } from "@/lib/courses";
import { query } from "@/lib/db";
import { courseVars, dateFmt } from "@/lib/site";
import { Card, CourseIcon, EmptyState, Page, PageHeader, Pill, SectionTitle, btn } from "@/components/ui";

export const metadata: Metadata = { title: "Studio" };

export default async function Studio() {
  const user = await requireTeacher();
  const [courses, pendingRows, activity] = await Promise.all([
    listCourses(),
    query<{ course_id: number; n: number }>(
      `SELECT u.course_id, COUNT(*)::int AS n FROM submissions s
         JOIN activities a ON a.id = s.activity_id JOIN units u ON u.id = a.unit_id
        WHERE s.status = 'pending' GROUP BY u.course_id`,
    ),
    query<{ name: string; title: string; at: Date; course_id: number; what: string }>(
      `(SELECT us.name, a.title, t.created_at AS at, u.course_id, 'quiz ' || t.score || '/' || t.total AS what
          FROM attempts t JOIN users us ON us.id = t.user_id JOIN activities a ON a.id = t.activity_id JOIN units u ON u.id = a.unit_id
         ORDER BY t.created_at DESC LIMIT 8)
       UNION ALL
       (SELECT us.name, a.title, s.updated_at AS at, u.course_id,
               CASE WHEN s.status = 'checked' THEN 'checks ' || s.passed || '/' || s.total ELSE 'answer sent' END AS what
          FROM submissions s JOIN users us ON us.id = s.user_id JOIN activities a ON a.id = s.activity_id JOIN units u ON u.id = a.unit_id
         ORDER BY s.updated_at DESC LIMIT 8)
       ORDER BY at DESC LIMIT 8`,
    ),
  ]);
  const pending = new Map(pendingRows.map((r) => [r.course_id, r.n]));
  const active = courses.filter((c) => !c.archived);
  const archived = courses.filter((c) => c.archived);
  const byId = new Map(courses.map((c) => [c.id, c]));

  return (
    <Page>
      <PageHeader
        eyebrow="Studio"
        title={
          <>
            Your <span className="marker">courses</span>
          </>
        }
        actions={
          <>
            <Link href="/studio/import" className={btn("secondary")}>
              Import
            </Link>
            <Link href="/studio/new" className={btn("primary")}>
              + New course
            </Link>
          </>
        }
      />

      <div className="grid lg:grid-cols-[1fr_320px] gap-8 items-start">
        <div>
          {active.length === 0 ? (
            <EmptyState
              icon="📚"
              title="Create your first course"
              text="A course holds sessions; each session holds quizzes and exercises. Students join it with a code."
              action={
                <Link href="/studio/new" className={btn("primary")}>
                  + New course
                </Link>
              }
            />
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {active.map((c) => (
                <Card key={c.id} className="relative overflow-hidden group hover:shadow-lift transition-shadow">
                  <div style={courseVars(c.color)}>
                    <div className="h-1.5 bg-c" />
                    <div className="p-5">
                      <div className="flex items-start gap-3">
                        <CourseIcon icon={c.icon} />
                        <div className="min-w-0 flex-1">
                          <h2 className="font-display text-xl font-semibold leading-tight">
                            <Link href={`/studio/${c.id}`} className="after:absolute after:inset-0">
                              {c.title}
                            </Link>
                          </h2>
                          {c.title_tr && (
                            <p dir="auto" className="text-sm text-muted">
                              {c.title_tr}
                            </p>
                          )}
                        </div>
                        {(pending.get(c.id) ?? 0) > 0 && <Pill tone="bad">{pending.get(c.id)} to review</Pill>}
                      </div>
                      <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
                        {[
                          ["Students", c.students],
                          ["Sessions", c.units],
                          ["Activities", c.activities],
                        ].map(([k, v]) => (
                          <div key={k} className="rounded-xl bg-paper py-2">
                            <dd className="font-display text-xl font-semibold tabular-nums">{v}</dd>
                            <dt className="text-[11px] uppercase tracking-wider text-muted">{k}</dt>
                          </div>
                        ))}
                      </dl>
                      <div className="mt-4 flex items-center justify-between text-sm">
                        <span className="text-muted">Join code</span>
                        <code className="font-code font-semibold tracking-[0.2em] bg-c-soft text-c-ink rounded-lg px-2.5 py-1">{c.join_code}</code>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {archived.length > 0 && (
            <details className="mt-10">
              <summary className="cursor-pointer text-sm text-muted hover:text-ink">Archived courses ({archived.length})</summary>
              <ul className="mt-3 grid sm:grid-cols-2 gap-2">
                {archived.map((c) => (
                  <li key={c.id}>
                    <Link href={`/studio/${c.id}/settings`} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 hover:border-line-2" style={courseVars(c.color)}>
                      <CourseIcon icon={c.icon} size="sm" />
                      <span className="font-medium truncate">{c.title}</span>
                      <span className="ml-auto text-xs text-muted">{c.students} students</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <Card className="p-5">
            <SectionTitle>Latest activity</SectionTitle>
            {activity.length === 0 ? (
              <p className="text-sm text-muted">When students practise, you will see it here.</p>
            ) : (
              <ul className="space-y-3">
                {activity.map((r, k) => (
                  <li key={k} className="text-sm flex gap-3" style={courseVars(byId.get(r.course_id)?.color ?? "teal")}>
                    <span className="mt-1.5 w-2 h-2 rounded-full bg-c shrink-0" />
                    <div className="min-w-0">
                      <div>
                        <span className="font-medium">{r.name}</span> <span className="text-muted">·</span> {r.title}
                      </div>
                      <div className="text-xs text-muted">
                        {r.what} · {dateFmt.format(new Date(r.at))}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5 text-sm text-muted">
            Signed in as <span className="text-ink font-medium">{user.email}</span>. Students only see the courses they joined with a code, and only
            the sessions you publish.
          </Card>
        </aside>
      </div>
    </Page>
  );
}
