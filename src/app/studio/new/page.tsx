import type { Metadata } from "next";
import { requireTeacher } from "@/lib/auth";
import { createCourse } from "@/app/actions/studio";
import { CourseForm } from "@/components/course-form";
import { Page, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "New course" };

export default async function NewCourse() {
  await requireTeacher();
  return (
    <Page>
      <PageHeader back={{ href: "/studio", label: "Studio" }} title="New course" />
      <CourseForm action={createCourse} submitLabel="Create the course" />
    </Page>
  );
}
