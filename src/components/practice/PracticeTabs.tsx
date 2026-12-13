"use client";

import { useState, type ReactNode } from "react";

import { Leaderboard } from "./Leaderboard";

/** Problem | Leaderboard switch for the left side of /practice. */
export function PracticeTabs({ problem }: { problem: ReactNode }) {
  const [tab, setTab] = useState<"problem" | "board">("problem");
  return (
    <div className="mt-6">
      <div role="group" aria-label="Show" className="inline-flex rounded-lg border border-border bg-surface p-1">
        {(
          [
            ["problem", "Problem"],
            ["board", "Leaderboard"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold transition-colors ${
              tab === k ? "bg-button text-on-accent" : "text-muted hover:bg-fg/5 hover:text-fg"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {/* The problem stays in the page (hidden) so it's always there for search engines and screen readers. */}
      <div hidden={tab !== "problem"} className="mt-6">
        {problem}
      </div>
      {tab === "board" && (
        <div className="mt-6">
          <Leaderboard />
        </div>
      )}
    </div>
  );
}
