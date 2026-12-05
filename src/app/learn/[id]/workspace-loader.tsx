"use client";

import dynamic from "next/dynamic";

// The workspace reads drafts from localStorage, so it is rendered in the browser only.
export const WorkspaceLoader = dynamic(() => import("./html-workspace").then((m) => m.HtmlWorkspace), {
  ssr: false,
  loading: () => (
    <div className="grid lg:grid-cols-[minmax(300px,360px)_1fr_1fr] gap-3 h-[560px]">
      <div className="bg-surface border border-line rounded-2xl animate-pulse" />
      <div className="bg-[#1f1f1a] rounded-2xl animate-pulse hidden lg:block" />
      <div className="bg-surface border border-line rounded-2xl hidden lg:block" />
    </div>
  ),
});
