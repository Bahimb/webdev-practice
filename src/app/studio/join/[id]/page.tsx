import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { requireTeacher } from "@/lib/auth";
import { getCourse } from "@/lib/courses";
import { query } from "@/lib/db";
import { SITE_NAME, courseVars } from "@/lib/site";
import { CourseIcon } from "@/components/ui";

export const metadata = { title: "Join the course" };

/** Big code + QR code to show on the projector on the first day. */
export default async function JoinScreen({ params }: PageProps<"/studio/join/[id]">) {
  await requireTeacher();
  const course = await getCourse(Number((await params).id));
  if (!course) notFound();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const origin = `${proto}://${host}`;
  const url = `${origin}/join/${course.join_code}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, color: { dark: "#1a1a17", light: "#ffffff" }, errorCorrectionLevel: "M" });
  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM enrollments WHERE course_id = $1", [course.id]);

  return (
    <div style={courseVars(course.color)} className="min-h-[calc(100dvh-4rem)] dots grid place-items-center px-6 py-10">
      <div className="w-full max-w-5xl grid md:grid-cols-[1fr_auto] gap-10 md:gap-16 items-center">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <CourseIcon icon={course.icon} size="lg" />
            <div>
              <div className="font-display text-2xl sm:text-3xl font-semibold">{course.title}</div>
              {course.title_tr && (
                <div dir="auto" className="text-muted text-lg">
                  {course.title_tr}
                </div>
              )}
            </div>
          </div>
          <ol className="space-y-5 text-xl sm:text-2xl">
            <li className="flex gap-4 items-baseline">
              <span className="w-9 h-9 shrink-0 rounded-full bg-c text-white grid place-items-center text-base font-semibold translate-y-1">1</span>
              <span>
                Go to <strong className="font-code text-c-ink break-all">{host}</strong>
              </span>
            </li>
            <li className="flex gap-4 items-baseline">
              <span className="w-9 h-9 shrink-0 rounded-full bg-c text-white grid place-items-center text-base font-semibold translate-y-1">2</span>
              <span>Create your account (or log in)</span>
            </li>
            <li className="flex gap-4 items-baseline">
              <span className="w-9 h-9 shrink-0 rounded-full bg-c text-white grid place-items-center text-base font-semibold translate-y-1">3</span>
              <span>Type this code:</span>
            </li>
          </ol>
          <div className="mt-6 flex flex-wrap gap-2 sm:gap-3" aria-label={`Join code ${course.join_code}`}>
            {course.join_code.split("").map((ch, i) => (
              <span
                key={i}
                className="w-14 h-20 sm:w-20 sm:h-28 grid place-items-center rounded-2xl bg-surface border-2 border-ink shadow-[0_6px_0_var(--color-ink)] font-code text-4xl sm:text-6xl font-bold"
              >
                {ch}
              </span>
            ))}
          </div>
        </div>
        <div className="text-center">
          <div className="bg-surface p-5 rounded-3xl shadow-lift border border-line inline-block">
            <div className="w-56 h-56 sm:w-72 sm:h-72 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
          <p className="mt-4 text-muted">or scan with your phone</p>
          <p className="mt-6 text-sm text-muted">
            <span className="font-semibold text-ink tabular-nums">{n}</span> student{n === 1 ? "" : "s"} joined · {SITE_NAME}
          </p>
        </div>
      </div>
    </div>
  );
}
