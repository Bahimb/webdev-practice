import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getActivities, listCourses, myCourses, progressFor, type Course } from "@/lib/courses";
import { courseVars, TIME_ZONE } from "@/lib/site";
import { Card, CourseIcon, EmptyState, Page, ProgressRing, SectionTitle, btn } from "@/components/ui";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "My courses" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TIME_ZONE }).format(new Date()));
  return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function Home() {
  const user = await requireUser();
  const courses: Course[] = user.isTeacher ? (await listCourses(false)) : await myCourses(user.id);

  const cards = await Promise.all(
    courses.map(async (c) => {
      const acts = await getActivities(c.id, true);
      const prog = await progressFor(user.id, acts);
      const done = acts.filter((a) => prog.get(a.id)?.done).length;
      const next = acts.find((a) => !prog.get(a.id)?.done);
      return { c, total: acts.length, done, next };
    }),
  );

  return (
    <Page>
      <div className="grid lg:grid-cols-[1fr_380px] gap-8 items-start">
        <div>
          <header className="mb-8 animate-rise">
            <p className="text-muted">{greeting()},</p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight">{user.name.split(" ")[0]}</h1>
            {user.isTeacher && (
              <p className="mt-3 text-sm text-muted">
                You are a teacher: this is what your students see.{" "}
                <Link href="/studio" className="text-ink font-medium underline underline-offset-4 decoration-marker decoration-2">
                  Go to the Studio
                </Link>
              </p>
            )}
          </header>

          <SectionTitle>{user.isTeacher ? "All courses (student view)" : "My courses"}</SectionTitle>
          {cards.length === 0 ? (
            <EmptyState
              icon="🎒"
              title="You haven't joined a course yet"
              text="Ask your teacher for the course code, then type it in the box on this page."
            />
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {cards.map(({ c, total, done, next }) => {
                const pct = total ? Math.round((done / total) * 100) : 0;
                return (
                  <Card key={c.id} className="group relative overflow-hidden flex flex-col hover:shadow-lift transition-shadow animate-rise">
                    <div style={courseVars(c.color)} className="flex flex-col flex-1">
                      <div className="h-1.5 bg-c" />
                      <div className="p-5 flex-1 flex flex-col">
                        <div className="flex items-start gap-3">
                          <CourseIcon icon={c.icon} />
                          <div className="min-w-0 flex-1">
                            <h2 className="font-display text-xl font-semibold leading-tight">
                              <Link href={`/courses/${c.id}`} className="after:absolute after:inset-0">
                                {c.title}
                              </Link>
                            </h2>
                            {c.title_tr && (
                              <p dir="auto" className="text-muted text-sm mt-0.5">
                                {c.title_tr}
                              </p>
                            )}
                          </div>
                          <ProgressRing value={pct} />
                        </div>
                        <div className="mt-auto pt-6 flex items-center justify-between gap-3 text-sm">
                          <span className="text-muted">
                            {done} of {total} done
                          </span>
                          {next ? (
                            <Link href={`/learn/${next.id}`} className="relative z-10 font-medium text-c-ink hover:underline truncate max-w-[60%]">
                              Continue: {next.title} →
                            </Link>
                          ) : total > 0 ? (
                            <span className="font-medium text-good">All done 🎉</span>
                          ) : (
                            <span className="text-muted">Nothing yet</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 space-y-4">
          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold">Join a course</h2>
            <p className="text-sm text-muted mt-1 mb-4">Type the 6-letter code your teacher gave you.</p>
            <JoinForm />
          </Card>
          {user.isTeacher && (
            <Link href="/studio" className={`${btn("secondary")} w-full`}>
              Open the Studio
            </Link>
          )}
        </aside>
      </div>
    </Page>
  );
}
