"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

function Inner({ children, className, title, pendingLabel }: { children: ReactNode; className: string; title?: string; pendingLabel?: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} title={title} aria-label={title} disabled={pending}>
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

/** A one-button form for a server action, with an optional "are you sure?" question. */
export function ActionButton({
  action,
  children,
  className,
  confirm,
  title,
  pendingLabel,
}: {
  action: () => Promise<void>;
  children: ReactNode;
  className: string;
  confirm?: string;
  title?: string;
  pendingLabel?: ReactNode;
}) {
  return (
    <form
      action={action}
      className="contents"
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <Inner className={className} title={title} pendingLabel={pendingLabel}>
        {children}
      </Inner>
    </form>
  );
}
