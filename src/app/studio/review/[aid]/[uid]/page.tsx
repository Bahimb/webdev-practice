import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { getActivity, getCourse } from "@/lib/courses";
import { query } from "@/lib/db";
import { courseVars, dateFmt } from "@/lib/site";
import type { ExerciseData } from "@/lib/types";
import { Card, Page, Pill, SectionTitle, TrText } from "@/components/ui";
import { ReviewForm } from "./review-form";

export const metadata = { title: "Review an answer" };

export default async function ReviewOne({ params }: PageProps<"/studio/review/[aid]/[uid]">) {
  await requireTeacher();
  const { aid, uid } = await params;
  const a = await getActivity(Number(aid));
  const ex = a?.data as ExerciseData | undefined;
  if (!a || ex?.type !== "written") notFound();
  const userId = Number(uid);
  const [sub] = await query<{ name: string; email: string; content: string; status: string; points: number | null; feedback: string | null; attempts: number; updated_at: Date }>(
    `SELECT us.name, us.email, s.content, s.status, s.points, s.feedback, s.attempts, s.updated_at
       FROM submissions s JOIN users us ON us.id = s.user_id WHERE s.user_id = $1 AND s.activity_id = $2`,
    [userId, a.id],
  );
  if (!sub) notFound();
  const course = (await getCourse(a.course_id))!;
  const [{ n: left }] = await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM submissions WHERE status = 'pending' AND NOT (user_id = $1 AND activity_id = $2)", [userId, a.id]);

  return (
    <div style={courseVars(course.color)}>
      <Page>
        <div className="flex flex-wrap items-center gap-3 mb-6 text-sm">
          <Link href="/studio/review" className="text-muted hover:text-ink">
            ← Review
          </Link>
          <span className="text-muted">
            · {left} other{left === 1 ? "" : "s"} waiting
          </span>
        </div>

        <div className="grid lg:grid-cols-[1fr_380px] gap-8 items-start">
          <div className="space-y-6 min-w-0">
            <div>
              <p className="text-sm text-muted mb-1">
                {course.icon} {course.title} · {a.unit_title}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">{a.title}</h1>
            </div>
            <Card className="p-5">
              <SectionTitle>Question</SectionTitle>
              <ol className="space-y-3">
                {ex.steps.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    {ex.steps.length > 1 && <span className="w-6 h-6 shrink-0 grid place-items-center rounded-full bg-c-soft text-c-ink text-xs font-semibold">{i + 1}</span>}
                    <TrText t={s} />
                  </li>
                ))}
              </ol>
            </Card>
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-3">
                <span className="w-10 h-10 rounded-full bg-c text-white grid place-items-center font-semibold">{sub.name.trim().charAt(0).toUpperCase()}</span>
                <div>
                  <div className="font-semibold">{sub.name}</div>
                  <div className="text-xs text-muted">
                    Sent {dateFmt.format(new Date(sub.updated_at))}
                    {sub.attempts > 1 ? ` · version ${sub.attempts}` : ""}
                  </div>
                </div>
                {sub.status === "reviewed" ? <Pill tone="good" className="ml-auto">Corrected</Pill> : <Pill tone="bad" className="ml-auto">Waiting</Pill>}
              </div>
              {ex.format === "code" ? (
                <pre className="rounded-2xl bg-[#1d1c19] text-[#f2efe6] p-5 font-code text-[13px] leading-6 overflow-auto shadow-card">{sub.content}</pre>
              ) : (
                <Card className="p-6">
                  <p dir="auto" className="whitespace-pre-wrap break-words text-[17px] leading-relaxed">
                    {sub.content}
                  </p>
                </Card>
              )}
            </div>
          </div>

          <aside className="lg:sticky lg:top-24">
            <ReviewForm
              key={`${a.id}-${userId}`}
              userId={userId}
              activityId={a.id}
              max={ex.points}
              points={sub.points}
              feedback={sub.feedback ?? ""}
              hasNext={left > 0}
            />
          </aside>
        </div>
      </Page>
    </div>
  );
}
