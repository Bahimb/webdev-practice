"use client";

import { useState, useTransition } from "react";
import { submitWritten } from "@/app/actions/student";
import { Alert, btn } from "@/components/ui";

export function WrittenAnswer({
  activityId,
  format,
  initial,
  status,
}: {
  activityId: number;
  format: "text" | "code";
  initial: string;
  status: "none" | "pending" | "reviewed";
}) {
  const [text, setText] = useState(initial);
  const [msg, setMsg] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const locked = status === "reviewed";
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  function send() {
    setMsg(null);
    start(async () => {
      const r = await submitWritten(activityId, text);
      if (r?.error) setMsg({ tone: "bad", text: r.error });
      else setMsg({ tone: "good", text: "Sent! Your teacher will correct it. You can still change it until then." });
    });
  }

  return (
    <div className="space-y-3">
      <label htmlFor="answer" className="sr-only">
        Your answer
      </label>
      <textarea
        id="answer"
        value={text}
        onChange={(e) => setText(e.target.value)}
        readOnly={locked}
        dir="auto"
        spellCheck={format === "text"}
        placeholder={format === "code" ? "Write your code here…" : "Write your answer here…"}
        className={`w-full min-h-[320px] rounded-2xl border border-line-2 p-4 outline-none focus:border-ink focus:ring-4 focus:ring-ink/5 leading-relaxed ${
          format === "code" ? "font-code text-sm bg-[#1f1f1a] text-[#f2efe6] caret-marker border-black" : "bg-surface"
        } ${locked ? "opacity-80" : ""}`}
      />
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted">{format === "text" ? `${words} word${words === 1 ? "" : "s"}` : `${text.split("\n").length} lines`}</span>
        {!locked && (
          <button onClick={send} disabled={pending || !text.trim()} className={`${btn("primary")} ml-auto`}>
            {pending ? "Sending…" : status === "pending" ? "Send again" : "Send to my teacher"}
          </button>
        )}
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </div>
  );
}
