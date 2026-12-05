"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function NavLink({ href, children, exact = false }: { href: string; children: ReactNode; exact?: boolean }) {
  const path = usePathname();
  // /studio is active on /studio/… but not on /studio/review
  const active = exact
    ? path === href
    : href === "/studio"
      ? path.startsWith("/studio") && !path.startsWith("/studio/review")
      : href === "/home"
        ? path === "/home" || path.startsWith("/courses") || path.startsWith("/learn")
        : path.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative inline-flex items-center whitespace-nowrap px-3 py-2 rounded-xl transition-colors ${
        active ? "text-ink font-medium bg-surface shadow-card" : "text-muted hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

/** Tabs under a page header (Studio course pages). */
export function Tabs({
  items,
  className = "border-b border-line mb-8",
}: {
  items: { href: string; label: ReactNode; exact?: boolean; also?: string[] }[];
  className?: string;
}) {
  const path = usePathname();
  return (
    <nav className={`flex gap-1 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 ${className}`}>
      {items.map((it) => {
        const active =
          (it.exact ? path === it.href : path.startsWith(it.href)) || (it.also ?? []).some((p) => path.startsWith(p));
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={`relative px-3.5 py-3 text-sm whitespace-nowrap transition-colors ${
              active ? "text-ink font-medium" : "text-muted hover:text-ink"
            }`}
          >
            {it.label}
            {active && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-c" />}
          </Link>
        );
      })}
    </nav>
  );
}
