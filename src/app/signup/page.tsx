import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const next = (await searchParams).next;
  const nextPath = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  if (await getCurrentUser()) redirect(nextPath ?? "/home");
  return (
    <AuthShell title="Create your account" subtitle="It takes 20 seconds. Then join your course with the code from your teacher.">
      <AuthForm mode="signup" next={nextPath} />
    </AuthShell>
  );
}
