import type { Metadata } from "next";
import { requireTeacher } from "@/lib/auth";
import { Page, PageHeader } from "@/components/ui";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Import a course" };

export default async function ImportPage() {
  await requireTeacher();
  return (
    <Page>
      <PageHeader
        back={{ href: "/studio", label: "Studio" }}
        title="Import a course"
        tr={null}
      />
      <p className="text-muted max-w-2xl -mt-4 mb-8">
        Use a file you exported from a course (Settings → Export), or a file a colleague sent you. The course is added as a new course with
        a new join code; nothing you already have is changed.
      </p>
      <ImportForm />
    </Page>
  );
}
