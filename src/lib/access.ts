import "server-only";
import { notFound } from "next/navigation";
import { requireUser, type User } from "./auth";
import { getActivity, getCourse, isEnrolled } from "./courses";

/** The course, if the user is its teacher or a student who joined it. */
export async function courseForUser(courseId: number) {
  const user = await requireUser();
  const course = await getCourse(courseId);
  if (!course) notFound();
  if (!user.isTeacher && (course.archived || !(await isEnrolled(user.id, course.id)))) notFound();
  return { user, course };
}

/** The activity, if the user may open it (students: joined + session published). */
export async function activityForUser(activityId: number) {
  const user = await requireUser();
  const activity = await getActivity(activityId);
  if (!activity) notFound();
  if (!(await canOpen(user, activity))) notFound();
  const course = (await getCourse(activity.course_id))!;
  return { user, activity, course };
}

export async function canOpen(user: User, activity: { course_id: number; unit_published: boolean }) {
  if (user.isTeacher) return true;
  return activity.unit_published && (await isEnrolled(user.id, activity.course_id));
}
