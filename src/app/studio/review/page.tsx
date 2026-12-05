import Link from "next/link";
import { requireTeacher } from "@/lib/auth";
import { query } from "@/lib/db";
import { courseVars, dateFmt } from "@/lib/site";
import type { CourseColor } from "@/lib/types";
import { Card, CourseIcon, EmptyState, Page, PageHeader, Pill, SectionTitle, btn } from "@/components/ui";

export const metadata = { title: "Review" };

type Row = {
  user_id: number;
  activity_id: number;
  name: string;
  title: string;
  course_id: number;
  course_title: string;
  color: CourseColor;
  icon: string;
  content: string;
  updated_at: Date;
  points: number | null;
  max: number;
};

export default async function ReviewInbox() {
  await requireTeacher();
  const sql = (status: string, order: string, limit: number) =>
    query<Row>(
      `SELECT s.user_id, s.activity_id, us.name, a.title, c.id AS course_id, c.title AS course_title, c.color, c.icon,
              LEFT(s.content, 220) AS content, s.updated_at, s.points, (a.data->>'points')::int AS max
         FROM submissions s
         JOIN users us ON us.id = s.user_id
         JOIN activities a ON a.id = s.activity_id
         JOIN units u ON u.id = a.unit_id
         JOIN courses c ON c.id = u.course_id
        WHERE s.status = '${status}'
        ORDER BY ${order} LIMIT ${limit}`,
    );
  const [pending, reviewed] = await Promise.all([sql("pending", "s.updated_at ASC", 300), sql("reviewed", "s.reviewed_at DESC", 15)]);

  // group the inbox by activity
  const groups = new Map<number, Row[]>();
  for (const r of pending) groups.set(r.activity_id, [...(groups.get(r.activity_id) ?? []), r]);

  return (
    <Page>
      <PageHeader
        eyebrow="Review"
        title={pending.length ? <>{pending.length} answer{pending.length === 1 ? "" : "s"} to <span className="marker">correct</span></> : "All caught up"}
        actions={
          pending.length > 0 && (
            <Link href={`/studio/review/${pending[0].activity_id}/${pending[0].user_id}`} className={btn("primary", "lg")}>
              Start reviewing →
            </Link>
          )
        }
      />

      {pending.length === 0 ? (
        <EmptyState icon="☕" title="Nothing waiting" text="Answers to written exercises land here. Quizzes and coding exercises are checked automatically." />
      ) : (
        <div className="space-y-6">
          {[...groups.values()].map((rows) => {
            const f = rows[0];
            return (
              <section key={f.activity_id} style={courseVars(f.color)}>
                <div className="flex items-center gap-3 mb-3">
                  <CourseIcon icon={f.icon} size="sm" />
                  <div className="min-w-0">
                    <h2 className="font-semibold leading-tight">{f.title}</h2>
                    <p className="text-xs text-muted">{f.course_title}</p>
                  </div>
                  <Pill tone="bad" className="ml-auto">
                    {rows.length} waiting
                  </Pill>
                </div>
                <Card className="divide-y divide-line overflow-hidden">
                  {rows.map((r) => (
                    <Link key={r.user_id} href={`/studio/review/${r.activity_id}/${r.user_id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-paper/60">
                      <span className="w-9 h-9 shrink-0 rounded-full bg-c-soft text-c-ink grid place-items-center text-sm font-semibold">{r.name.trim().charAt(0).toUpperCase()}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{r.name}</span>
                        <span className="block text-sm text-muted truncate">{r.content}</span>
                      </span>
                      <span className="text-xs text-muted shrink-0">{dateFmt.format(new Date(r.updated_at))}</span>
                    </Link>
                  ))}
                </Card>
              </section>
            );
          })}
        </div>
      )}

      {reviewed.length > 0 && (
        <section className="mt-12">
          <SectionTitle>Recently corrected</SectionTitle>
          <Card className="divide-y divide-line overflow-hidden">
            {reviewed.map((r) => (
              <Link key={`${r.activity_id}-${r.user_id}`} href={`/studio/review/${r.activity_id}/${r.user_id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-paper/60 text-sm" style={courseVars(r.color)}>
                <span className="w-2 h-2 rounded-full bg-c shrink-0" />
                <span className="font-medium">{r.name}</span>
                <span className="text-muted truncate flex-1 min-w-0">{r.title}</span>
                <Pill tone="good">
                  {r.points}/{r.max}
                </Pill>
              </Link>
            ))}
          </Card>
        </section>
      )}
    </Page>
  );
}
