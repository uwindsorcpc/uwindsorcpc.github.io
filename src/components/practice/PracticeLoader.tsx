"use client";

import dynamic from "next/dynamic";

/** Loads the editor side only in the browser: it reads saved drafts from localStorage. */
const PracticeApp = dynamic(() => import("./PracticeApp"), {
  ssr: false,
  loading: () => <div className="h-[30rem] animate-pulse rounded-lg border border-border bg-surface lg:h-[36rem]" />,
});

export function PracticeLoader() {
  return <PracticeApp />;
}
