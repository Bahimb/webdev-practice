import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = (await searchParams).next;
  const nextPath = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  const user = await getCurrentUser();
  if (user) redirect(nextPath ?? (user.isTeacher ? "/studio" : "/home"));
  return (
    <AuthShell title="Welcome back" subtitle="Log in to continue where you stopped.">
      <AuthForm mode="login" next={nextPath} />
    </AuthShell>
  );
}
