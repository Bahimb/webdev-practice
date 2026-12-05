import type { Metadata } from "next";
import Link from "next/link";
import { activityForUser } from "@/lib/access";
import { getActivities, getActivity, getUnits } from "@/lib/courses";
import { query } from "@/lib/db";
import { courseVars, dateFmt } from "@/lib/site";
import type { ExerciseData, QuizData } from "@/lib/types";
import { activityMeta, activityType } from "@/components/activity-meta";
import { ActivityGlyph, Card, Pill, TrText, btn } from "@/components/ui";
import { QuizPlayer, type PlayerQuestion } from "./quiz-player";
import { WorkspaceLoader } from "./workspace-loader";
import { WrittenAnswer } from "./written-answer";

export async function generateMetadata({ params }: PageProps<"/learn/[id]">): Promise<Metadata> {
  const a = await getActivity(Number((await params).id));
  return { title: a?.title ?? "Activity" };
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default async function LearnPage({ params }: PageProps<"/learn/[id]">) {
  const { user, activity, course } = await activityForUser(Number((await params).id));
  const preview = user.isTeacher;
  const [units, all] = await Promise.all([getUnits(course.id, !preview), getActivities(course.id, !preview)]);
  const unitIndex = units.findIndex((u) => u.id === activity.unit_id);
  const idx = all.findIndex((a) => a.id === activity.id);
  const prev = all[idx - 1];
  const nextA = all[idx + 1];
  const next = nextA ? { href: `/learn/${nextA.id}`, title: nextA.title } : null;
  const courseHref = `/courses/${course.id}`;
  const type = activityType(activity);
  const wide = type === "html";

  const header = (
    <header className={`mb-6 ${wide ? "" : "max-w-3xl mx-auto"}`}>
      <nav className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted mb-4" aria-label="Breadcrumb">
        <Link href={courseHref} className="hover:text-ink inline-flex items-center gap-1.5">
          <span aria-hidden>{course.icon}</span> {course.title}
        </Link>
        <span aria-hidden>/</span>
        <span className="truncate max-w-[60vw]">
          Session {unitIndex + 1}
        </span>
      </nav>
      <div className="flex items-start gap-4">
        <ActivityGlyph kind={type} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">{activity.title}</h1>
          <div className="text-sm text-muted mt-1 flex flex-wrap gap-x-3">
            <span>{activityMeta(activity)}</span>
            {activity.title_tr && <span dir="auto">{activity.title_tr}</span>}
          </div>
        </div>
        {preview && (
          <Link href={`/studio/${course.id}/activities/${activity.id}`} className={`${btn("secondary", "sm")} hidden sm:inline-flex`}>
            Edit
          </Link>
        )}
      </div>
    </header>
  );

  let body: React.ReactNode;

  if (activity.kind === "quiz") {
    const quiz = activity.data as QuizData;
    // Answers stay on the server. Options are shuffled every time.
    const questions: PlayerQuestion[] = quiz.questions.map((q) => ({
      id: q.id,
      kind: q.kind,
      prompt: q.prompt,
      code: q.code,
      options: q.kind === "short" ? [] : shuffle(q.options.map((text, index) => ({ text, index }))),
    }));
    body =
      questions.length === 0 ? (
        <Card className="max-w-3xl mx-auto p-8 text-center text-muted">This quiz has no questions yet.</Card>
      ) : (
        <QuizPlayer activityId={activity.id} questions={questions} courseHref={courseHref} next={next} />
      );
  } else {
    const ex = activity.data as ExerciseData;
    const sub = (
      await query<{ content: string; updated_at: Date; status: string; points: number | null; feedback: string | null }>(
        "SELECT content, updated_at, status, points, feedback FROM submissions WHERE user_id = $1 AND activity_id = $2",
        [user.id, activity.id],
      )
    )[0];

    if (ex.type === "html") {
      body = (
        <WorkspaceLoader
          key={activity.id}
          activityId={activity.id}
          userId={user.id}
          file={ex.file}
          steps={ex.steps}
          starter={ex.starter}
          savedCode={sub?.content ?? null}
          savedAt={sub ? new Date(sub.updated_at).getTime() : 0}
          checkLabels={ex.checks.map((c) => c.label)}
          next={next}
        />
      );
    } else {
      const status = (sub?.status as "pending" | "reviewed" | undefined) ?? "none";
      body = (
        <div className="max-w-3xl mx-auto space-y-5">
          <Card className="p-6">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted mb-3">The question</h2>
            <ol className="space-y-3">
              {ex.steps.map((s, k) => (
                <li key={k} className="flex gap-3">
                  {ex.steps.length > 1 && (
                    <span className="w-6 h-6 shrink-0 rounded-full bg-c-soft text-c-ink text-xs font-semibold grid place-items-center mt-0.5">
                      {k + 1}
                    </span>
                  )}
                  <TrText t={s} className="leading-relaxed text-[16px]" />
                </li>
              ))}
            </ol>
            <p className="text-sm text-muted mt-4">Your teacher will correct it · {ex.points} points</p>
          </Card>

          {status === "reviewed" && sub && (
            <Card className="p-6 border-c/30 animate-pop">
              <div className="flex items-center gap-4">
                <div className="font-display text-4xl font-semibold tabular-nums text-c-ink">
                  {sub.points}
                  <span className="text-xl text-muted">/{ex.points}</span>
                </div>
                <div>
                  <div className="font-semibold">Corrected by your teacher</div>
                  <div className="text-sm text-muted">{dateFmt.format(new Date(sub.updated_at))}</div>
                </div>
              </div>
              {sub.feedback && (
                <div dir="auto" className="mt-4 rounded-xl bg-paper px-4 py-3 border-l-4 border-marker whitespace-pre-wrap">
                  {sub.feedback}
                </div>
              )}
            </Card>
          )}
          {status === "pending" && (
            <div className="flex items-center gap-2">
              <Pill tone="warn">Waiting for review</Pill>
              <span className="text-sm text-muted">Sent {sub && dateFmt.format(new Date(sub.updated_at))}</span>
            </div>
          )}

          <WrittenAnswer activityId={activity.id} format={ex.format} initial={sub?.content ?? ""} status={status} />
        </div>
      );
    }
  }

  return (
    <div style={courseVars(course.color)}>
      <div className={`${wide ? "max-w-[1600px]" : "max-w-6xl"} mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8`}>
        {header}
        {body}
        <nav className={`mt-10 grid grid-cols-2 gap-3 ${wide ? "" : "max-w-3xl mx-auto"}`} aria-label="Other activities">
          {prev ? (
            <Link href={`/learn/${prev.id}`} className="group rounded-2xl border border-line bg-surface px-4 py-3 hover:border-line-2 shadow-card">
              <div className="text-xs text-muted">← Previous</div>
              <div className="font-medium truncate">{prev.title}</div>
            </Link>
          ) : (
            <span />
          )}
          {nextA ? (
            <Link href={`/learn/${nextA.id}`} className="group rounded-2xl border border-line bg-surface px-4 py-3 hover:border-line-2 shadow-card text-right">
              <div className="text-xs text-muted">Next →</div>
              <div className="font-medium truncate">{nextA.title}</div>
            </Link>
          ) : (
            <Link href={courseHref} className="rounded-2xl border border-line bg-surface px-4 py-3 hover:border-line-2 shadow-card text-right">
              <div className="text-xs text-muted">Finished</div>
              <div className="font-medium truncate">Back to the course</div>
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}
