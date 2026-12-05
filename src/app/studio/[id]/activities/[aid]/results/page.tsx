import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { getActivity } from "@/lib/courses";
import { query } from "@/lib/db";
import { gradeQuiz, type Answer } from "@/lib/grading";
import { runRules } from "@/lib/rules";
import { dateFmt } from "@/lib/site";
import type { ExerciseData, QuizData } from "@/lib/types";
import { activityMeta, activityType } from "@/components/activity-meta";
import { ActivityGlyph, Card, EmptyState, Page, Pill, Rich, SectionTitle, btn, scoreTone } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/studio/[id]/activities/[aid]/results">) {
  const a = await getActivity(Number((await params).aid));
  return { title: a ? `Results · ${a.title}` : "Results" };
}

const LETTERS = "ABCDEFGHIJ";

function Bar({ pct, tone }: { pct: number; tone: "good" | "bad" | "warn" | "neutral" }) {
  const color = { good: "bg-good", bad: "bg-bad", warn: "bg-warn", neutral: "bg-line-2" }[tone];
  return (
    <div className="h-2 rounded-full bg-paper-2 overflow-hidden">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(pct, pct > 0 ? 3 : 0)}%` }} />
    </div>
  );
}

export default async function ActivityResults({ params }: PageProps<"/studio/[id]/activities/[aid]/results">) {
  await requireTeacher();
  const { id, aid } = await params;
  const a = await getActivity(Number(aid));
  if (!a || a.course_id !== Number(id)) notFound();
  const type = activityType(a);
  const base = `/studio/${a.course_id}`;

  const header = (
    <div className="flex flex-wrap items-center gap-4 mb-8">
      <ActivityGlyph kind={type} />
      <div className="min-w-0 flex-1">
        <Link href={base} className="text-sm text-muted hover:text-ink">
          ← Content
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">{a.title}</h1>
        <p className="text-sm text-muted">
          {activityMeta(a)} · {a.unit_title}
        </p>
      </div>
      <Link href={`${base}/activities/${a.id}`} className={btn("secondary")}>
        Edit
      </Link>
    </div>
  );

  // ───── Quiz ─────
  if (type === "quiz") {
    const quiz = a.data as QuizData;
    const rows = await query<{ user_id: number; name: string; email: string; answers: Record<string, Answer>; score: number; total: number; created_at: Date; n: number; best: number }>(
      `SELECT DISTINCT ON (t.user_id) t.user_id, us.name, us.email, t.answers, t.score, t.total, t.created_at,
              COUNT(*) OVER (PARTITION BY t.user_id)::int AS n,
              MAX(t.score * 100 / NULLIF(t.total, 0)) OVER (PARTITION BY t.user_id)::int AS best
         FROM attempts t JOIN users us ON us.id = t.user_id
        WHERE t.activity_id = $1
        ORDER BY t.user_id, t.created_at ASC`,
      [a.id],
    );
    if (!rows.length)
      return (
        <Page className="!pt-2">
          {header}
          <EmptyState icon="📭" title="Nobody took this quiz yet" text="Results appear here as soon as a student finishes it." />
        </Page>
      );

    // per question, on each student's FIRST try (the most honest picture of what they knew)
    const graded = rows.map((r) => ({ r, g: gradeQuiz(quiz, r.answers ?? {}) }));
    const perQ = quiz.questions.map((q, qi) => {
      const right = graded.filter(({ g }) => g.results[qi]?.correct).length;
      const picks = q.kind === "short" ? [] : q.options.map((_, oi) => graded.filter(({ r }) => (r.answers?.[q.id] as number[] | undefined)?.includes(oi)).length);
      const wrongTyped =
        q.kind === "short"
          ? Object.entries(
              graded
                .filter(({ g }) => !g.results[qi]?.correct)
                .map(({ r }) => String(r.answers?.[q.id] ?? "").trim())
                .filter(Boolean)
                .reduce<Record<string, number>>((m, s) => ((m[s.toLowerCase()] = (m[s.toLowerCase()] ?? 0) + 1), m), {}),
            )
              .sort((x, y) => y[1] - x[1])
              .slice(0, 4)
          : [];
      return { q, qi, pct: Math.round((right / rows.length) * 100), picks, wrongTyped };
    });
    const avgFirst = Math.round(graded.reduce((s, { g }) => s + (g.total ? g.score / g.total : 0), 0) / rows.length * 100);
    const avgBest = Math.round(rows.reduce((s, r) => s + (r.best ?? 0), 0) / rows.length);
    const hardest = [...perQ].sort((x, y) => x.pct - y.pct).filter((x) => x.pct < 60).slice(0, 3);

    return (
      <Page className="!pt-2">
        {header}
        <div className="grid sm:grid-cols-3 gap-3 mb-8">
          {[
            [rows.length, rows.length === 1 ? "student took it" : "students took it"],
            [`${avgFirst}%`, "average on the first try"],
            [`${avgBest}%`, "average of best scores"],
          ].map(([v, l]) => (
            <Card key={String(l)} className="px-5 py-4">
              <div className="font-display text-3xl font-semibold tabular-nums">{v}</div>
              <div className="text-sm text-muted">{l}</div>
            </Card>
          ))}
        </div>

        {hardest.length > 0 && (
          <div className="mb-8 rounded-2xl bg-bad-soft/60 border border-bad/15 px-5 py-4">
            <div className="text-sm font-semibold text-bad mb-1">Worth explaining again in class</div>
            <ul className="text-sm space-y-0.5">
              {hardest.map((h) => (
                <li key={h.q.id}>
                  <a href={`#q${h.qi + 1}`} className="hover:underline">
                    Q{h.qi + 1}. <Rich text={h.q.prompt.text} />
                  </a>{" "}
                  <span className="text-bad font-medium">{h.pct}% right</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid lg:grid-cols-[1fr_340px] gap-8 items-start">
          <section>
            <SectionTitle aside={<span className="text-xs text-muted">First try of each student</span>}>Question by question</SectionTitle>
            <ol className="space-y-3">
              {perQ.map(({ q, qi, pct, picks, wrongTyped }) => (
                <li key={q.id} id={`q${qi + 1}`}>
                  <Card className="p-5">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 shrink-0 grid place-items-center rounded-lg bg-c-soft text-c-ink text-xs font-bold">{qi + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          <Rich text={q.prompt.text} />
                        </p>
                      </div>
                      <Pill tone={scoreTone(pct)}>{pct}% right</Pill>
                    </div>
                    {q.kind !== "short" ? (
                      <ul className="mt-4 space-y-2 pl-10">
                        {q.options.map((o, oi) => {
                          const right = q.answer.includes(oi);
                          const p = Math.round((picks[oi] / rows.length) * 100);
                          return (
                            <li key={oi} className="grid grid-cols-[1fr_110px_44px] items-center gap-3 text-sm">
                              <span className={`truncate ${right ? "font-medium text-good" : ""}`}>
                                <span className="text-muted mr-1.5">{LETTERS[oi]}</span>
                                <Rich text={o} /> {right && "✓"}
                              </span>
                              <Bar pct={p} tone={right ? "good" : p >= 25 ? "bad" : "neutral"} />
                              <span className="text-right tabular-nums text-muted">{picks[oi]}</span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="mt-3 pl-10 text-sm">
                        <div className="text-muted">
                          Accepted: {q.accepted.map((x) => <code key={x} className="chip mr-1">{x}</code>)}
                        </div>
                        {wrongTyped.length > 0 && (
                          <div className="mt-2 text-muted">
                            Wrong answers typed:{" "}
                            {wrongTyped.map(([w, n]) => (
                              <span key={w} className="inline-flex items-center gap-1 mr-2">
                                <code className="chip !text-bad">{w}</code>
                                {n > 1 && <span className="text-xs">×{n}</span>}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                </li>
              ))}
            </ol>
          </section>
          <section className="lg:sticky lg:top-24">
            <SectionTitle>Students</SectionTitle>
            <Card className="divide-y divide-line">
              {[...rows]
                .sort((x, y) => (y.best ?? 0) - (x.best ?? 0))
                .map((r) => (
                  <Link key={r.user_id} href={`${base}/students/${r.user_id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-paper/60 text-sm">
                    <span className="flex-1 min-w-0 truncate font-medium">{r.name}</span>
                    <span className="text-xs text-muted">
                      {r.n} tr{r.n === 1 ? "y" : "ies"}
                    </span>
                    <Pill tone={scoreTone(r.best ?? 0)}>{r.best ?? 0}%</Pill>
                  </Link>
                ))}
            </Card>
          </section>
        </div>
      </Page>
    );
  }

  // ───── Exercises ─────
  const ex = a.data as ExerciseData;
  const subs = await query<{
    user_id: number;
    name: string;
    content: string;
    passed: number | null;
    total: number | null;
    best_passed: number | null;
    status: string;
    points: number | null;
    attempts: number;
    updated_at: Date;
  }>(
    `SELECT s.user_id, us.name, s.content, s.passed, s.total, s.best_passed, s.status, s.points, s.attempts, s.updated_at
       FROM submissions s JOIN users us ON us.id = s.user_id
      WHERE s.activity_id = $1 ORDER BY us.name`,
    [a.id],
  );
  if (!subs.length)
    return (
      <Page className="!pt-2">
        {header}
        <EmptyState icon="📭" title="No answers yet" text="You will see every student's work here." />
      </Page>
    );

  // re-run the current checks on each student's latest code
  const checkStats =
    ex.type === "html"
      ? (() => {
          const results = subs.map((s) => runRules(ex.checks, s.content ?? ""));
          return ex.checks.map((c, i) => ({ label: c.label, pct: Math.round((results.filter((r) => r[i]?.ok).length / subs.length) * 100) }));
        })()
      : [];

  return (
    <Page className="!pt-2">
      {header}
      <div className="grid lg:grid-cols-[1fr_360px] gap-8 items-start">
        <section>
          <SectionTitle>{subs.length} student{subs.length === 1 ? "" : "s"}</SectionTitle>
          <Card className="divide-y divide-line overflow-hidden">
            {subs.map((s) => {
              const isWritten = ex.type === "written";
              const href = isWritten ? `/studio/review/${a.id}/${s.user_id}` : `${base}/students/${s.user_id}?a=${a.id}`;
              const pct = !isWritten && s.total ? Math.round(((s.best_passed ?? 0) / s.total) * 100) : null;
              return (
                <Link key={s.user_id} href={href} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-paper/60">
                  <span className="font-medium flex-1 min-w-0 truncate">{s.name}</span>
                  <span className="text-xs text-muted">{dateFmt.format(new Date(s.updated_at))}</span>
                  {isWritten ? (
                    s.status === "reviewed" ? (
                      <Pill tone="good">
                        {s.points}/{ex.points} pts
                      </Pill>
                    ) : (
                      <Pill tone="bad">To review</Pill>
                    )
                  ) : (
                    <>
                      <span className="text-xs text-muted">{s.attempts} checks</span>
                      <Pill tone={scoreTone(pct)}>
                        {s.best_passed}/{s.total}
                      </Pill>
                    </>
                  )}
                </Link>
              );
            })}
          </Card>
        </section>
        {checkStats.length > 0 && (
          <section className="lg:sticky lg:top-24">
            <SectionTitle aside={<span className="text-xs text-muted">Latest code of each student</span>}>Checks passed</SectionTitle>
            <Card className="p-5 space-y-3.5">
              {checkStats.map((c, i) => (
                <div key={i} className="text-sm">
                  <div className="flex justify-between gap-3 mb-1">
                    <span className="min-w-0">
                      <Rich text={c.label} />
                    </span>
                    <span className="tabular-nums text-muted shrink-0">{c.pct}%</span>
                  </div>
                  <Bar pct={c.pct} tone={scoreTone(c.pct)} />
                </div>
              ))}
            </Card>
          </section>
        )}
      </div>
    </Page>
  );
}
