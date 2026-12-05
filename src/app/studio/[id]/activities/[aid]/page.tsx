import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { getActivity, getUnits } from "@/lib/courses";
import { query } from "@/lib/db";
import { BUILTINS } from "@/lib/rules";
import { Page } from "@/components/ui";
import { ActivityEditor } from "./editor";

export async function generateMetadata({ params }: PageProps<"/studio/[id]/activities/[aid]">) {
  const a = await getActivity(Number((await params).aid));
  return { title: a ? `Edit · ${a.title}` : "Edit" };
}

export default async function EditActivity({ params }: PageProps<"/studio/[id]/activities/[aid]">) {
  await requireTeacher();
  const { id, aid } = await params;
  const a = await getActivity(Number(aid));
  if (!a || a.course_id !== Number(id)) notFound();
  const units = await getUnits(a.course_id);
  const [{ n }] =
    a.kind === "quiz"
      ? await query<{ n: number }>("SELECT COUNT(DISTINCT user_id)::int AS n FROM attempts WHERE activity_id = $1", [a.id])
      : await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM submissions WHERE activity_id = $1", [a.id]);

  return (
    <Page className="!pt-0">
      <ActivityEditor
        key={a.id}
        activityId={a.id}
        courseId={a.course_id}
        kind={a.kind}
        title={a.title}
        titleTr={a.title_tr ?? ""}
        unitId={a.unit_id}
        data={a.data}
        units={units.map((u) => ({ id: u.id, title: u.title }))}
        builtins={Object.entries(BUILTINS).map(([name, b]) => ({ name, description: b.description }))}
        stats={{ students: n, label: n === 1 ? "student tried it" : "students tried it" }}
      />
    </Page>
  );
}
