import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCourseByCode } from "@/lib/courses";
import { query } from "@/lib/db";
import { EmptyState, Page, btn } from "@/components/ui";
import Link from "next/link";

// A link the teacher can share: /join/ABC123
export default async function JoinLink({ params }: PageProps<"/join/[code]">) {
  const code = (await params).code.toUpperCase();
  const user = await getCurrentUser();
  if (!user) redirect(`/signup?next=${encodeURIComponent(`/join/${code}`)}`);
  const course = await getCourseByCode(code);
  if (!course) {
    return (
      <Page>
        <EmptyState
          icon="🔎"
          title={`No course has the code ${code}`}
          text="Check the code with your teacher, then type it on your home page."
          action={<Link href="/home" className={btn()}>Go to my courses</Link>}
        />
      </Page>
    );
  }
  await query("INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [user.id, course.id]);
  redirect(`/courses/${course.id}`);
}
