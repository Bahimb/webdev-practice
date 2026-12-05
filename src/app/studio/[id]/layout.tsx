import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { getCourse } from "@/lib/courses";
import { query } from "@/lib/db";
import { courseVars } from "@/lib/site";
import { CourseIcon, Pill, btn } from "@/components/ui";
import { Tabs } from "@/components/nav-link";
import { CopyButton } from "@/components/copy-button";

export default async function CourseStudioLayout({ children, params }: LayoutProps<"/studio/[id]">) {
  await requireTeacher();
  const course = await getCourse(Number((await params).id));
  if (!course) notFound();
  const [{ n: students }] = await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM enrollments WHERE course_id = $1", [course.id]);
  const base = `/studio/${course.id}`;

  return (
    <div style={courseVars(course.color)}>
      <div className="bg-c-soft/60 border-b border-line">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <Link href="/studio" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-4">
            <span aria-hidden>←</span> Studio
          </Link>
          <div className="flex flex-wrap items-center gap-4 pb-5">
            <CourseIcon icon={course.icon} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">{course.title}</h1>
                {course.archived && <Pill tone="warn">Archived</Pill>}
              </div>
              <div className="text-sm text-muted mt-0.5 flex flex-wrap gap-x-3">
                {course.title_tr && <span dir="auto">{course.title_tr}</span>}
                <span>
                  {students} student{students === 1 ? "" : "s"}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl bg-surface border border-line pl-3 pr-1 h-10 shadow-card">
                <span className="text-xs text-muted mr-1">Code</span>
                <code className="font-code font-semibold tracking-[0.2em] text-c-ink">{course.join_code}</code>
                <CopyButton text={course.join_code} />
              </div>
              <Link href={`/studio/join/${course.id}`} target="_blank" className={btn("secondary")}>
                Show to class
              </Link>
              <Link href={`/courses/${course.id}`} className={btn("ghost")}>
                Student view ↗
              </Link>
            </div>
          </div>
          <Tabs
            items={[
              { href: base, label: "Content", exact: true, also: [`${base}/activities`] },
              { href: `${base}/results`, label: "Results" },
              { href: `${base}/students`, label: "Students" },
              { href: `${base}/settings`, label: "Settings" },
            ]}
            className="-mb-px"
          />
        </div>
      </div>
      {children}
    </div>
  );
}
