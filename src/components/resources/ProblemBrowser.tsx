"use client";

import Link from "next/link";
import { useState } from "react";

import { PLATFORMS, type Platform, type ProblemsByPlatform } from "@/lib/db/types";
import { ProblemSetView } from "./ProblemSetView";

const NAMES: Record<Platform, string> = { kattis: "Kattis", codeforces: "Codeforces", leetcode: "LeetCode" };

const count = (all: ProblemsByPlatform, p: Platform) => all[p].easy.length + all[p].medium.length + all[p].hard.length;

/** The club's picked problems for every platform, one at a time, switched with the buttons on top. */
export function ProblemBrowser({ initial }: { initial: ProblemsByPlatform }) {
  const [platform, setPlatform] = useState<Platform>("kattis");

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div role="group" aria-label="Platform" className="inline-flex flex-wrap rounded-lg border border-border bg-surface p-1">
          {PLATFORMS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={platform === p}
              onClick={() => setPlatform(p)}
              className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
                platform === p ? "bg-button text-on-accent" : "text-muted hover:bg-fg/5 hover:text-fg"
              }`}
            >
              {NAMES[p]} <span className={`font-normal ${platform === p ? "opacity-80" : ""}`}>{count(initial, p)}</span>
            </button>
          ))}
        </div>
        <Link
          href={`/resources/${platform}`}
          className="text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          How to get started on {NAMES[platform]} →
        </Link>
      </div>
      {/* key: start each platform with fresh filters, since tags and rating scales differ */}
      <ProblemSetView key={platform} platform={platform} initial={initial} />
    </div>
  );
}
