import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { logout } from "@/app/actions/auth";
import { SITE_NAME } from "@/lib/site";
import { btn } from "./ui";
import { NavLink } from "./nav-link";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden className="shrink-0">
        <rect width="32" height="32" rx="9" fill="#1a1a17" />
        <path d="M9 16.5l4.6 4.5L23 11" fill="none" stroke="#f9d64a" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-display text-[1.35rem] font-semibold tracking-tight">{SITE_NAME}</span>
    </span>
  );
}

export async function TopBar() {
  const user = await getCurrentUser();
  let pending = 0;
  if (user?.isTeacher) {
    const r = await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM submissions WHERE status = 'pending'");
    pending = r[0]?.n ?? 0;
  }
  const initials = user?.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <header className="sticky top-0 z-30 bg-paper/85 backdrop-blur-md border-b border-line">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-3">
        <Link href={user ? (user.isTeacher ? "/studio" : "/home") : "/"} aria-label={`${SITE_NAME} home`}>
          <Logo />
        </Link>

        {user ? (
          <>
            <nav className="ml-2 sm:ml-6 flex items-center gap-1 text-sm">
              <span className={user.isTeacher ? "hidden sm:contents" : "contents"}>
                <NavLink href="/home">{user.isTeacher ? "Student view" : "My courses"}</NavLink>
              </span>
              {user.isTeacher && <NavLink href="/studio">Studio</NavLink>}
              {user.isTeacher && (
                <NavLink href="/studio/review">
                  Review
                  {pending > 0 && (
                    <span className="ml-1.5 inline-grid place-items-center min-w-5 h-5 px-1 rounded-full bg-bad text-white text-[11px] font-semibold">
                      {pending}
                    </span>
                  )}
                </NavLink>
              )}
            </nav>
            <details className="ml-auto relative group">
              <summary className="list-none cursor-pointer flex items-center gap-2 rounded-full pl-1 pr-3 py-1 hover:bg-paper-2 [&::-webkit-details-marker]:hidden">
                <span className="w-8 h-8 rounded-full bg-ink text-white grid place-items-center text-xs font-semibold">{initials}</span>
                <span className="hidden sm:block text-sm font-medium max-w-40 truncate">{user.name}</span>
                <span className="hidden sm:block text-muted text-xs" aria-hidden>
                  ▾
                </span>
              </summary>
              <div className="absolute right-0 mt-2 w-60 bg-surface border border-line rounded-2xl shadow-lift p-2 animate-pop origin-top-right">
                <div className="px-3 py-2">
                  <div className="font-medium truncate">{user.name}</div>
                  <div className="text-xs text-muted truncate">{user.email}</div>
                  {user.isTeacher && (
                    <span className="inline-block mt-2 text-[11px] font-semibold uppercase tracking-wider bg-marker rounded px-1.5 py-0.5">
                      Teacher
                    </span>
                  )}
                </div>
                <div className="h-px bg-line my-1" />
                {user.isTeacher && (
                  <Link href="/home" className="sm:hidden block px-3 py-2 rounded-xl text-sm hover:bg-paper-2">
                    Student view
                  </Link>
                )}
                <form action={logout}>
                  <button className="w-full text-left px-3 py-2 rounded-xl text-sm hover:bg-paper-2">Log out</button>
                </form>
              </div>
            </details>
          </>
        ) : (
          <nav className="ml-auto flex items-center gap-2">
            <Link href="/login" className={btn("ghost", "sm")}>
              Log in
            </Link>
            <Link href="/signup" className={btn("primary", "sm")}>
              Create account
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
