import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { btn } from "@/components/ui";
import { courseVars } from "@/lib/site";

export default async function Landing() {
  const user = await getCurrentUser();
  if (user) redirect(user.isTeacher ? "/studio" : "/home");

  const steps = [
    { n: "1", t: "Create your account", d: "Your name, email and a password. That's all." },
    { n: "2", t: "Join your course", d: "Type the 6-letter code your teacher gives you in class." },
    { n: "3", t: "Practise", d: "QCM with explanations, coding exercises that check your code, written answers." },
  ];

  return (
    <div className="overflow-hidden">
      <section className="relative">
        <div className="absolute inset-0 dots [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24 pb-16">
          <div className="max-w-3xl animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full bg-surface border border-line px-3 py-1 text-sm text-muted shadow-card">
              <span className="w-1.5 h-1.5 rounded-full bg-good" /> For students and their teacher
            </span>
            <h1 className="font-display text-5xl sm:text-7xl font-semibold tracking-tight leading-[0.98] mt-6 text-balance">
              Practise what you <span className="marker">learned in class</span>.
            </h1>
            <p className="text-lg sm:text-xl text-muted mt-6 max-w-xl">
              Quizzes, coding exercises and written questions for each session. You see your progress, your teacher sees
              where the class needs help.
            </p>
            <div className="flex flex-wrap gap-3 mt-9">
              <Link href="/signup" className={btn("primary", "lg")}>
                Create my account
              </Link>
              <Link href="/login" className={btn("secondary", "lg")}>
                I already have one
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="grid md:grid-cols-3 gap-4">
          {steps.map((s, i) => (
            <div
              key={s.n}
              className="bg-surface border border-line rounded-2xl p-6 shadow-card animate-rise"
              style={{ animationDelay: `${120 + i * 80}ms` }}
            >
              <span className="font-display text-5xl font-semibold text-line-2">{s.n}</span>
              <h2 className="font-display text-xl font-semibold mt-3">{s.t}</h2>
              <p className="text-muted mt-1">{s.d}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 grid md:grid-cols-[1.3fr_1fr] gap-4">
          <div className="rounded-2xl p-6 sm:p-8 bg-c text-white relative overflow-hidden" style={courseVars("teal")}>
            <div className="absolute -right-10 -bottom-10 text-[160px] leading-none opacity-15 select-none" aria-hidden>
              ✓
            </div>
            <h2 className="font-display text-2xl font-semibold">Checked as you go</h2>
            <p className="mt-2 text-white/85 max-w-md">
              Answer a QCM and see right away which answers are right, with a short explanation for each one. Write code
              and see each requirement turn green.
            </p>
          </div>
          <div className="rounded-2xl p-6 sm:p-8 bg-ink text-white">
            <h2 className="font-display text-2xl font-semibold">Are you the teacher?</h2>
            <p className="mt-2 text-white/75">
              Create courses and sessions, write your questions, and follow every student from the Studio.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
