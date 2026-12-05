"use client";

import { useState } from "react";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {}
      }}
      className="text-xs font-medium px-2.5 py-1.5 rounded-lg hover:bg-paper-2 text-muted hover:text-ink"
    >
      {done ? "Copied ✓" : label}
    </button>
  );
}
