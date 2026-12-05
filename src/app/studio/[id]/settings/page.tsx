import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { getCourse } from "@/lib/courses";
import { newCode, setArchived, updateCourse } from "@/app/actions/studio";
import { ActionButton } from "@/components/action-button";
import { CourseForm } from "@/components/course-form";
import { Card, Page, btn } from "@/components/ui";
import { DeleteCourse } from "./delete-course";

export const metadata = { title: "Course settings" };

function Row({ title, text, children, danger }: { title: string; text: React.ReactNode; children: React.ReactNode; danger?: boolean }) {
  return (
    <div className={`flex flex-wrap items-center gap-4 px-5 py-4 ${danger ? "bg-bad-soft/30" : ""}`}>
      <div className="flex-1 min-w-60">
        <h3 className={`font-medium ${danger ? "text-bad" : ""}`}>{title}</h3>
        <p className="text-sm text-muted">{text}</p>
      </div>
      {children}
    </div>
  );
}

export default async function Settings({ params }: PageProps<"/studio/[id]/settings">) {
  await requireTeacher();
  const course = await getCourse(Number((await params).id));
  if (!course) notFound();

  return (
    <Page className="!pt-2 space-y-12">
      <section>
        <h2 className="font-display text-xl font-semibold mb-5">Details</h2>
        <CourseForm
          action={updateCourse.bind(null, course.id)}
          initial={{ title: course.title, title_tr: course.title_tr ?? "", description: course.description, color: course.color, icon: course.icon }}
          submitLabel="Save changes"
        />
      </section>

      <section className="max-w-3xl">
        <h2 className="font-display text-xl font-semibold mb-5">Class access and files</h2>
        <Card className="divide-y divide-line overflow-hidden">
          <Row
            title="Join code"
            text={
              <>
                Now <code className="chip font-semibold tracking-widest">{course.join_code}</code>. A new code stops the old one from working; students already in the
                course stay in.
              </>
            }
          >
            <ActionButton action={newCode.bind(null, course.id)} className={btn("secondary", "sm")} confirm="Make a new join code? The current one will stop working.">
              New code
            </ActionButton>
          </Row>
          <Row title="Export" text="Download the whole course (sessions, quizzes, exercises, checks) as a file. Import it later, or share it with a colleague. Student results are not included.">
            <a href={`/studio/${course.id}/export`} className={btn("secondary", "sm")} download>
              ↓ Download .json
            </a>
          </Row>
          <Row
            title={course.archived ? "Archived" : "Archive"}
            text={
              course.archived
                ? "Students can't open this course or join it. Results are kept. Restore it to make it active again."
                : "At the end of the year: hides the course from students and stops the code. Nothing is deleted; you can restore it."
            }
          >
            <ActionButton action={setArchived.bind(null, course.id, !course.archived)} className={btn("secondary", "sm")}>
              {course.archived ? "Restore" : "Archive"}
            </ActionButton>
          </Row>
        </Card>
      </section>

      <section className="max-w-3xl">
        <h2 className="font-display text-xl font-semibold mb-5 text-bad">Danger zone</h2>
        <Card className="overflow-hidden border-bad/20">
          <Row danger title="Delete this course" text="Deletes the course, all its activities and every student result in it. This can't be undone. Export it first if you may need it.">
            <DeleteCourse courseId={course.id} title={course.title} />
          </Row>
        </Card>
      </section>
    </Page>
  );
}
