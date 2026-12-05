import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { getActivities, getCourse, getUnits, progressFor } from "@/lib/courses";
import { query } from "@/lib/db";
import { gradeQuiz, type Answer } from "@/lib/grading";
import { runRules } from "@/lib/rules";
import { dateFmt, dayFmt } from "@/lib/site";
import type { ExerciseData, QuizData } from "@/lib/types";
import { removeStudent } from "@/app/actions/studio";
import { ActionButton } from "@/components/action-button";
import { activityType } from "@/components/activity-meta";
import { ActivityGlyph, Card, Page, Pill, Rich, SectionTitle, btn, scoreTone } from "@/components/ui";
import { ResetPassword } from "./reset-password";

export const metadata = { title: "Student" };

const LETTERS = "ABCDEFGHIJ";

export default async function StudentPage({ params, searchParams }: PageProps<"/studio/[id]/students/[uid]">) {
  await requireTeacher();
  const { id, uid } = await params;
  const sp = await searchParams;
  const course = await getCourse(Number(id));
  const userId = Number(uid);
  if (!course || !Number.isInteger(userId)) notFound();
  const [student] = await query<{ id: number; name: string; email: string; joined_at: Date }>(
    "SELECT u.id, u.name, u.email, e.joined_at FROM users u JOIN enrollments e ON e.user_id = u.id AND e.course_id = $2 WHERE u.id = $1",
    [userId, course.id],
  );
  if (!student) notFound();
  const [units, activities] = await Promise.all([getUnits(course.id), getActivities(course.id)]);
  const progress = await progressFor(student.id, activities);
  const base = `/studio/${course.id}`;
  const selId = Number(typeof sp.a === "string" ? sp.a : NaN);
  const selected = activities.find((a) => a.id === selId) ?? activities.find((a) => progress.has(a.id));

  return (
    <Page className="!pt-2">
      <Link href={`${base}/students`} className="text-sm text-muted hover:text-ink">
        ← All students
      </Link>
      <div className="flex flex-wrap items-center gap-4 mt-3 mb-8">
        <span className="w-14 h-14 rounded-2xl bg-c text-white grid place-items-center text-2xl font-display font-semibold">{student.name.trim().charAt(0).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">{student.name}</h1>
          <p className="text-sm text-muted">
            {student.email} · joined {dayFmt.format(new Date(student.joined_at))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ResetPassword studentId={student.id} name={student.name} />
          <ActionButton
            action={removeStudent.bind(null, course.id, student.id)}
            className={btn("danger", "sm")}
            confirm={`Remove ${student.name} from ${course.title}? Their results are kept, and they can join again with the code.`}
          >
            Remove from course
          </ActionButton>
        </div>
      </div>

      <div className="grid lg:grid-cols-[340px_1fr] gap-8 items-start">
        <nav aria-label="Activities" className="space-y-5 lg:sticky lg:top-24">
          {units.map((u) => {
            const acts = activities.filter((a) => a.unit_id === u.id);
            if (!acts.length) return null;
            return (
              <div key={u.id}>
                <SectionTitle>{u.title}</SectionTitle>
                <ul className="space-y-1">
                  {acts.map((a) => {
                    const p = progress.get(a.id);
                    const on = selected?.id === a.id;
                    return (
                      <li key={a.id}>
                        <Link
                          href={`?a=${a.id}`}
                          scroll={false}
                          aria-current={on ? "true" : undefined}
                          className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${on ? "bg-surface shadow-card ring-1 ring-c/30" : "hover:bg-surface/70"}`}
                        >
                          <ActivityGlyph kind={activityType(a)} done={p?.done && !p.pending && (p.pct ?? 0) >= 80} />
                          <span className={`flex-1 min-w-0 truncate ${p ? "" : "text-muted"}`}>{a.title}</span>
                          {p ? p.pending ? <Pill tone="ink">to review</Pill> : <Pill tone={scoreTone(p.pct)}>{p.label}</Pill> : <span className="text-xs text-muted">–</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        <section className="min-w-0">
          {!selected ? (
            <Card className="p-10 text-center text-muted">{student.name} hasn&apos;t done any activity yet.</Card>
          ) : (
            <ActivityDetail activity={selected} userId={student.id} base={base} />
          )}
        </section>
      </div>
    </Page>
  );
}

async function ActivityDetail({
  activity: a,
  userId,
  base,
}: {
  activity: Awaited<ReturnType<typeof getActivities>>[number];
  userId: number;
  base: string;
}) {
  const type = activityType(a);
  const head = (
    <div className="flex flex-wrap items-center gap-3 mb-4">
      <h2 className="font-display text-xl font-semibold mr-auto">{a.title}</h2>
      <Link href={`${base}/activities/${a.id}/results`} className={btn("ghost", "sm")}>
        Whole class →
      </Link>
    </div>
  );

  if (type === "quiz") {
    const quiz = a.data as QuizData;
    const attempts = await query<{ id: number; score: number; total: number; answers: Record<string, Answer>; created_at: Date }>(
      "SELECT id, score, total, answers, created_at FROM attempts WHERE user_id = $1 AND activity_id = $2 ORDER BY created_at DESC",
      [userId, a.id],
    );
    if (!attempts.length) return <>{head}<Card className="p-8 text-center text-muted">Not taken yet.</Card></>;
    const lastTry = attempts[0];
    const g = gradeQuiz(quiz, lastTry.answers ?? {});
    return (
      <>
        {head}
        <div className="flex flex-wrap gap-2 mb-5">
          {attempts.map((t, i) => (
            <span key={t.id} className="rounded-xl border border-line bg-surface px-3 py-2 text-sm">
              <span className="font-semibold tabular-nums">
                {t.score}/{t.total}
              </span>
              <span className="text-xs text-muted ml-2">
                {i === 0 ? "last · " : i === attempts.length - 1 ? "first · " : ""}
                {dateFmt.format(new Date(t.created_at))}
              </span>
            </span>
          ))}
        </div>
        <SectionTitle>Answers on the last try</SectionTitle>
        <ol className="space-y-2">
          {quiz.questions.map((q, qi) => {
            const r = g.results[qi];
            const given = lastTry.answers?.[q.id];
            return (
              <li key={q.id}>
                <Card className="p-4 flex gap-3">
                  <span className={`w-7 h-7 shrink-0 grid place-items-center rounded-full text-xs font-bold ${r?.correct ? "bg-good text-white" : "bg-bad-soft text-bad"}`}>
                    {r?.correct ? "✓" : "✗"}
                  </span>
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">
                      {qi + 1}. <Rich text={q.prompt.text} />
                    </p>
                    <p className="mt-1 text-muted">
                      Answered:{" "}
                      {given === undefined || (Array.isArray(given) && !given.length) ? (
                        <em>nothing</em>
                      ) : q.kind === "short" ? (
                        <code className="chip">{String(given)}</code>
                      ) : (
                        (given as number[]).map((i) => (
                          <span key={i} className="mr-2">
                            <strong>{LETTERS[i]}</strong> <Rich text={q.options[i] ?? ""} />
                          </span>
                        ))
                      )}
                    </p>
                    {!r?.correct && (
                      <p className="mt-0.5 text-good">
                        Right:{" "}
                        {q.kind === "short" ? (
                          <code className="chip">{q.accepted[0]}</code>
                        ) : (
                          q.answer.map((i) => (
                            <span key={i} className="mr-2">
                              <strong>{LETTERS[i]}</strong> <Rich text={q.options[i]} />
                            </span>
                          ))
                        )}
                      </p>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      </>
    );
  }

  const ex = a.data as ExerciseData;
  const [sub] = await query<{ content: string; passed: number | null; total: number | null; best_passed: number | null; status: string; points: number | null; feedback: string | null; attempts: number; updated_at: Date }>(
    "SELECT content, passed, total, best_passed, status, points, feedback, attempts, updated_at FROM submissions WHERE user_id = $1 AND activity_id = $2",
    [userId, a.id],
  );
  if (!sub) return <>{head}<Card className="p-8 text-center text-muted">Not started yet.</Card></>;

  if (ex.type === "written") {
    return (
      <>
        {head}
        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-3 mb-3 text-sm">
            {sub.status === "reviewed" ? (
              <Pill tone="good">
                {sub.points}/{ex.points} pts
              </Pill>
            ) : (
              <Pill tone="ink">to review</Pill>
            )}
            <span className="text-muted">Sent {dateFmt.format(new Date(sub.updated_at))}</span>
            <Link href={`/studio/review/${a.id}/${userId}`} className={`${btn("course", "sm")} ml-auto`}>
              {sub.status === "reviewed" ? "Change the mark" : "Review it"}
            </Link>
          </div>
          <pre className={`whitespace-pre-wrap break-words rounded-xl bg-paper p-4 text-sm ${ex.format === "code" ? "font-code" : "font-sans"}`}>{sub.content}</pre>
          {sub.feedback && <p className="mt-3 text-sm border-l-4 border-c pl-3">{sub.feedback}</p>}
        </Card>
      </>
    );
  }

  const checks = runRules(ex.checks, sub.content ?? "");
  return (
    <>
      {head}
      <div className="flex flex-wrap gap-2 mb-4 text-sm">
        <Pill tone={scoreTone(sub.total ? Math.round(((sub.best_passed ?? 0) / sub.total) * 100) : 0)}>
          best {sub.best_passed}/{sub.total}
        </Pill>
        <Pill>{sub.attempts} checks</Pill>
        <Pill>last {dateFmt.format(new Date(sub.updated_at))}</Pill>
      </div>
      <div className="grid xl:grid-cols-[1fr_280px] gap-4 items-start">
        <div className="rounded-2xl overflow-hidden bg-[#1d1c19] shadow-card">
          <div className="px-4 py-2 text-xs text-white/60 font-code border-b border-white/10">{ex.file} · latest version</div>
          <pre className="p-4 text-[13px] leading-6 text-[#f2efe6] font-code overflow-auto max-h-[70vh]">{sub.content}</pre>
        </div>
        <Card className="p-4">
          <SectionTitle>Checks on this code</SectionTitle>
          <ul className="space-y-2 text-sm">
            {checks.map((c, i) => (
              <li key={i} className="flex gap-2">
                <span className={c.ok ? "text-good" : "text-bad"}>{c.ok ? "✓" : "✗"}</span>
                <span className={c.ok ? "" : "text-ink-2"}>
                  <Rich text={c.label} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
