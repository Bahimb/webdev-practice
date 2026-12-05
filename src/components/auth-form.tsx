"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { login, signup, type FormState } from "@/app/actions/auth";
import { Alert, btn, Field, inputCls } from "./ui";

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "login" ? login : signup, undefined);
  const [show, setShow] = useState(false);
  const q = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {mode === "signup" && (
        <Field label="Full name" htmlFor="name">
          <input id="name" name="name" className={inputCls} placeholder="Amina Bensalem" required autoComplete="name" />
        </Field>
      )}
      <Field label="Email" htmlFor="email">
        <input
          id="email"
          name="email"
          type="email"
          className={inputCls}
          placeholder="amina@mail.com"
          required
          autoComplete="email"
          inputMode="email"
        />
      </Field>
      <Field label="Password" htmlFor="password" hint={mode === "signup" ? "At least 6 characters." : undefined}>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            className={`${inputCls} pr-16`}
            required
            minLength={mode === "signup" ? 6 : undefined}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium text-muted hover:text-ink px-2 py-1 rounded-lg"
          >
            {show ? "Hide" : "Show"}
          </button>
        </div>
      </Field>

      {state?.error && <Alert tone="bad">{state.error}</Alert>}

      <button disabled={pending} className={`${btn("primary", "lg")} w-full`}>
        {pending ? "One moment…" : mode === "login" ? "Log in" : "Create my account"}
      </button>

      <p className="text-sm text-center text-muted pt-1">
        {mode === "login" ? (
          <>
            New here?{" "}
            <Link href={`/signup${q}`} className="text-ink font-medium underline underline-offset-4 decoration-marker decoration-2">
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href={`/login${q}`} className="text-ink font-medium underline underline-offset-4 decoration-marker decoration-2">
              Log in
            </Link>
          </>
        )}
      </p>
      {mode === "login" && (
        <p className="text-xs text-center text-muted">Forgot your password? Ask your teacher to give you a new one.</p>
      )}
    </form>
  );
}
