"use client";

import { useEffect, useId, useState } from "react";

import { LANGUAGES } from "@/lib/practice/judge";
import { PROBLEM, SOLVED_KEY } from "@/lib/practice/problem";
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
  submission_id: string;
};

const LANG = Object.fromEntries(LANGUAGES.map((l) => [l.id, l.label.split(" ")[0]]));

function solvedAs() {
  try {
    return localStorage.getItem(SOLVED_KEY);
  } catch {
    return null;
  }
}

/** Everyone's fastest Accepted, ranked by time then memory. Code unlocks once you've solved it. */
export function Leaderboard() {
  const id = useId();
  const [language, setLanguage] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [open, setOpen] = useState<{ row: Row; code?: string; error?: string } | null>(null);
  // Read on every render: it changes as soon as this visitor gets Accepted on the right.
  const me = solvedAs();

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

  async function viewCode(row: Row) {
    if (!me) return;
    setOpen({ row });
    const { data, error } = await publicDb.rpc("practice_solution", { p_submission: row.submission_id, p_uwin_id: me });
    setOpen({ row, code: error ? undefined : (data as string), error: error ? error.message : undefined });
  }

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
        {me ? "You've solved it, so you can read everyone's code." : "Solve it yourself to unlock everyone's code."}
      </p>

      {open && (
        <section aria-label={`Solution by ${open.row.name}`} className="rounded-lg border border-accent/50 bg-surface">
          <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5 font-mono text-xs text-muted">
            <span>
              #{open.row.rank} <span className="text-fg">{open.row.name}</span> · {LANG[open.row.language]} · {open.row.time_ms} ms
            </span>
            <button type="button" onClick={() => setOpen(null)} className="hover:text-fg">
              Close
            </button>
          </header>
          {open.error ? (
            <p className="p-4 text-sm text-hard">{open.error}</p>
          ) : open.code == null ? (
            <p className="p-4 font-mono text-xs text-muted">Loading…</p>
          ) : (
            <pre className="max-h-80 overflow-auto p-4 font-mono text-xs leading-relaxed">{open.code}</pre>
          )}
        </section>
      )}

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
                <th className="py-2 pr-3 text-right">Tries</th>
                <th className="py-2">
                  <span className="sr-only">Code</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.submission_id} className={open?.row.submission_id === r.submission_id ? "bg-accent-soft" : ""}>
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
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{r.attempts}</td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => viewCode(r)}
                      disabled={!me}
                      title={me ? "Read this solution" : "Solve it first to read other people's code"}
                      className="text-accent underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
                    >
                      Code
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
