import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import type { Tr } from "@/lib/types";

// ───────────── Buttons ─────────────

type Variant = "primary" | "secondary" | "ghost" | "danger" | "course";
type Size = "sm" | "md" | "lg";

export function btn(variant: Variant = "primary", size: Size = "md") {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-[background,box-shadow,transform,color] active:translate-y-px disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap";
  const sizes = { sm: "h-8 px-3 text-sm", md: "h-10 px-4", lg: "h-12 px-6 text-base" };
  const variants = {
    primary: "bg-ink text-white hover:bg-black shadow-[0_1px_0_rgba(255,255,255,.15)_inset,0_1px_2px_rgba(0,0,0,.2)]",
    secondary: "bg-surface text-ink border border-line-2 hover:border-ink shadow-card",
    ghost: "text-ink-2 hover:bg-paper-2 hover:text-ink",
    danger: "bg-surface text-bad border border-bad/30 hover:bg-bad-soft",
    course: "bg-c text-white hover:brightness-110 shadow-card",
  };
  return `${base} ${sizes[size]} ${variants[variant]}`;
}

// ───────────── Layout ─────────────

export function Page({ children, wide = false, className = "" }: { children: ReactNode; wide?: boolean; className?: string }) {
  return <div className={`${wide ? "max-w-[1400px]" : "max-w-6xl"} mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 ${className}`}>{children}</div>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-surface border border-line rounded-2xl shadow-card ${className}`}>{children}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  tr,
  actions,
  back,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  tr?: string | null;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-8 animate-rise">
      {back && (
        <Link href={back.href} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-4">
          <span aria-hidden>←</span> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          {eyebrow && <div className="text-xs font-semibold uppercase tracking-[0.12em] text-muted mb-2">{eyebrow}</div>}
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.1] text-balance">{title}</h1>
          {tr && (
            <p dir="auto" className="text-muted text-lg mt-1.5">
              {tr}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 mb-3">
      <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">{children}</h2>
      {aside}
    </div>
  );
}

// ───────────── Text ─────────────

const HTML_TAGS = new Set(
  "a abbr article aside audio b body br button caption code div dl em footer form h1 h2 h3 h4 h5 h6 head header hr html i iframe img input label li link main meta nav ol option p pre section select small source span strong style table tbody td textarea tfoot th thead title tr u ul video script".split(
    " ",
  ),
);

/** Turns `code`, <tags> and &entities; into small code chips. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|<!DOCTYPE html>|<!--[^>]*-->|<\/?[a-zA-Z][\w-]*(?:\s+[\w-]+(?:="[^"]*")?)*\s*\/?>|&[a-z]+;)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{p}</Fragment>;
        if (p.startsWith("`")) return <code key={i} className="chip">{p.slice(1, -1)}</code>;
        // "<x and y>" in normal text is not a tag
        const name = p.match(/^<\/?([a-zA-Z][\w-]*)/)?.[1]?.toLowerCase();
        if (name && /\s/.test(p) && !p.includes("=") && !HTML_TAGS.has(name)) return <Fragment key={i}>{p}</Fragment>;
        return (
          <code key={i} className="chip">
            {p}
          </code>
        );
      })}
    </>
  );
}

/** Text with its translation under it. */
export function TrText({ t, className = "", trClassName = "" }: { t: Tr; className?: string; trClassName?: string }) {
  return (
    <div className={className}>
      <div>
        <Rich text={t.text} />
      </div>
      {t.tr && (
        <div dir="auto" className={`text-muted mt-1 text-[0.95em] ${trClassName}`}>
          <Rich text={t.tr} />
        </div>
      )}
    </div>
  );
}

// ───────────── Status ─────────────

export function Pill({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "good" | "bad" | "warn" | "course" | "ink";
  className?: string;
}) {
  const tones = {
    neutral: "bg-paper-2 text-ink-2",
    good: "bg-good-soft text-good",
    bad: "bg-bad-soft text-bad",
    warn: "bg-warn-soft text-warn",
    course: "bg-c-soft text-c-ink",
    ink: "bg-ink text-white",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function scoreTone(pct: number | null): "good" | "warn" | "bad" | "neutral" {
  if (pct === null) return "neutral";
  return pct >= 80 ? "good" : pct >= 50 ? "warn" : "bad";
}

export function ProgressBar({ value, className = "", color = "bg-c" }: { value: number; className?: string; color?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-1.5 rounded-full bg-paper-2 overflow-hidden ${className}`} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${color} transition-[width] duration-700`} style={{ width: `${v}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 52, stroke = 5, label }: { value: number; size?: number; stroke?: number; label?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative inline-grid place-items-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-paper-2" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * v) / 100}
          className="stroke-c transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="absolute text-[11px] font-semibold tabular-nums">{label ?? `${Math.round(v)}%`}</span>
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: string; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="border-2 border-dashed border-line-2 rounded-2xl px-6 py-12 text-center dots">
      <div className="text-4xl mb-3" aria-hidden>
        {icon}
      </div>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {text && <p className="text-muted mt-1 max-w-md mx-auto">{text}</p>}
      {action && <div className="mt-5 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

export function CourseIcon({ icon, size = "md" }: { icon: string; size?: "sm" | "md" | "lg" }) {
  const s = { sm: "w-8 h-8 text-base rounded-lg", md: "w-11 h-11 text-xl rounded-xl", lg: "w-16 h-16 text-3xl rounded-2xl" }[size];
  return (
    <span className={`${s} shrink-0 grid place-items-center bg-c-soft ring-1 ring-inset ring-c/15`} aria-hidden>
      {icon}
    </span>
  );
}

/** Icon for an activity kind. */
export function ActivityGlyph({ kind, done }: { kind: "quiz" | "html" | "written"; done?: boolean }) {
  const glyph = { quiz: "?", html: "</>", written: "✎" }[kind];
  return (
    <span
      className={`w-9 h-9 shrink-0 grid place-items-center rounded-xl text-sm font-semibold ${
        done ? "bg-c text-white" : "bg-c-soft text-c-ink"
      } ${kind === "html" ? "font-code text-[11px]" : ""}`}
      aria-hidden
    >
      {done ? "✓" : glyph}
    </span>
  );
}

// ───────────── Forms ─────────────

export const inputCls =
  "w-full rounded-xl border border-line-2 bg-surface px-3.5 py-2.5 outline-none transition-shadow placeholder:text-muted/70 focus:border-ink focus:ring-4 focus:ring-ink/5";

export function Field({ label, hint, children, htmlFor }: { label: ReactNode; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Alert({ tone, children }: { tone: "good" | "bad" | "warn"; children: ReactNode }) {
  const t = { good: "bg-good-soft text-good", bad: "bg-bad-soft text-bad", warn: "bg-warn-soft text-warn" }[tone];
  return (
    <p role={tone === "bad" ? "alert" : "status"} className={`rounded-xl px-3.5 py-2.5 text-sm ${t}`}>
      {children}
    </p>
  );
}
