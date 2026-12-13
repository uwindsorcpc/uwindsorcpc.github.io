"use client";

import { useEffect, useId, useState } from "react";

import { LANGUAGES } from "@/lib/practice/judge";
import { PROBLEM } from "@/lib/practice/problem";
import { publicDb } from "@/lib/supabase/clients";

type Row = {
  rank: number;
  name: string;
  uwin_hint: string;
  is_member: boolean;
  language: string;
  time_ms: number | null;
  memory_kb: number | null;
  attempts: number;
  solved_at: string;
};

const LANG = Object.fromEntries(LANGUAGES.map((l) => [l.id, l.label.split(" ")[0]]));

/** Everyone's fastest Accepted, ranked by time then memory. Only results are stored, never code. */
export function Leaderboard() {
  const id = useId();
  const [language, setLanguage] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    publicDb
      .rpc("practice_leaderboard", { p_problem: PROBLEM.slug, p_language: language || null })
      .then(({ data, error }) => {
        if (!active) return;
        setError(error ? "Couldn't load the leaderboard. Try again in a moment." : "");
        setRows(error ? [] : (data as Row[]));
      });
    return () => {
      active = false;
    };
  }, [language, reloadKey]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor={`${id}-lang`} className="text-sm text-muted">
            Language
          </label>
          <select
            id={`${id}-lang`}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="h-9 rounded-md border border-border bg-bg px-2 text-sm text-fg focus:border-accent focus:outline-none"
          >
            <option value="">All</option>
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {LANG[l.id]}
              </option>
            ))}
          </select>
        </div>
        <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="font-mono text-xs text-muted hover:text-fg">
          Refresh
        </button>
      </div>

      <p className="text-sm text-muted">
        Fastest Accepted solution per person, then least memory.{" "}
Only results are saved, not code.
      </p>

      {error ? (
        <p className="text-sm text-hard">{error}</p>
      ) : rows == null ? (
        <p className="font-mono text-sm text-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="border-y border-border py-6 text-sm text-muted">
          Nobody has solved it{language ? ` in ${LANG[language]}` : ""} yet. Be the first!
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="font-mono text-xs text-muted">
              <tr className="border-b border-border">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Lang</th>
                <th className="py-2 pr-3 text-right">Time</th>
                <th className="py-2 pr-3 text-right">Memory</th>
                <th className="py-2 text-right">Tries</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={`${r.rank}-${r.uwin_hint}`}>
                  <td className={`py-2 pr-3 font-mono font-bold ${r.rank <= 3 ? "text-medium" : "text-muted"}`}>{r.rank}</td>
                  <td className="py-2 pr-3">
                    <span className={r.is_member ? "text-fg" : "text-muted"}>{r.name}</span>{" "}
                    <span className="font-mono text-xs text-muted">{r.uwin_hint}</span>
                  </td>
                  <td className="py-2 pr-3">{LANG[r.language] ?? r.language}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{r.time_ms ?? "—"} ms</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">
                    {r.memory_kb == null ? "—" : `${(r.memory_kb / 1024).toFixed(1)} MB`}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums">{r.attempts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
