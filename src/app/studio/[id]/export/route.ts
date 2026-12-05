import { getCurrentUser } from "@/lib/auth";
import { exportCourse } from "@/lib/courses";

/** The whole course as a course-v1 JSON file (no student data). */
export async function GET(_req: Request, ctx: RouteContext<"/studio/[id]/export">) {
  const user = await getCurrentUser();
  if (!user?.isTeacher) return new Response("Not allowed", { status: 403 });
  const file = await exportCourse(Number((await ctx.params).id));
  if (!file) return new Response("Not found", { status: 404 });
  const slug = file.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "course";
  return new Response(JSON.stringify(file, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}.course.json"`,
      "Cache-Control": "no-store",
    },
  });
}
