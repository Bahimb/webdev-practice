import type { ReactNode } from "react";
import { courseVars } from "@/lib/site";

/** Two columns: the form, and a friendly preview of the app. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 grid lg:grid-cols-[1fr_1.05fr] gap-12 items-center">
      <div className="w-full max-w-sm mx-auto lg:mx-0 animate-rise">
        <h1 className="font-display text-4xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted mt-2 mb-8">{subtitle}</p>
        {children}
      </div>
      <Preview />
    </div>
  );
}

function Preview() {
  return (
    <div aria-hidden className="hidden lg:block relative h-[520px] rounded-[28px] bg-ink overflow-hidden">
      <div className="absolute inset-0 opacity-[0.12] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:20px_20px]" />
      <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-marker/20 blur-3xl" />

      {/* quiz card */}
      <div className="absolute left-10 top-12 w-[330px] bg-surface rounded-2xl p-5 shadow-lift rotate-[-2deg]" style={courseVars("teal")}>
        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted mb-2">Question 4 of 12</div>
        <div className="font-medium">A cell that takes 2 rows: which attribute?</div>
        <div className="mt-3 space-y-2 text-sm">
          {['colspan="2"', 'rowspan="2"', 'rows="2"'].map((o, i) => (
            <div
              key={o}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${
                i === 1 ? "border-good bg-good-soft" : "border-line"
              }`}
            >
              <span className={`w-4 h-4 rounded-full border-2 ${i === 1 ? "border-good bg-good" : "border-line-2"}`} />
              <code className="text-[13px]">{o}</code>
              {i === 1 && <span className="ml-auto text-good font-semibold">✓</span>}
            </div>
          ))}
        </div>
      </div>

      {/* code card */}
      <div className="absolute right-8 top-[190px] w-[300px] rounded-2xl bg-[#26261f] border border-white/10 p-4 shadow-lift rotate-[2.5deg]">
        <div className="flex gap-1.5 mb-3">
          <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
        </div>
        <pre className="text-[12px] leading-5 text-white/85">
          {`<form>
  <label for="email">Email</label>
  <input type="email" id="email"
         required>
  <button>Send</button>
</form>`}
        </pre>
      </div>

      {/* checks card */}
      <div className="absolute left-16 bottom-10 w-[300px] bg-surface rounded-2xl p-4 shadow-lift rotate-[-1deg]">
        {["A <form>", "Email is required", "The label is linked"].map((t) => (
          <div key={t} className="flex items-center gap-2.5 py-1.5 text-sm">
            <span className="w-5 h-5 rounded-full bg-good text-white grid place-items-center text-[11px] font-bold">✓</span>
            <code className="text-[13px]">{t}</code>
          </div>
        ))}
        <div className="mt-2 text-sm font-medium text-good">3/3 · Well done!</div>
      </div>
    </div>
  );
}
