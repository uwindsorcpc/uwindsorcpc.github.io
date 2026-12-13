"use client";

import { useEffect, useMemo, useState } from "react";

import { getAdminDb } from "@/lib/supabase/clients";
import { CLUB_TIMEZONE } from "@/lib/time";
import { inputClass, secondaryBtn } from "./styles";

type Submission = {
  id: string;
  problem: string;
  uwin_id: string;
  language: string;
  verdict: string;
  tests_passed: number;
  tests_total: number;
  time_ms: number | null;
  memory_kb: number | null;
  created_at: string;
};

const VERDICT: Record<string, { label: string; tone: string }> = {
  accepted: { label: "Accepted", tone: "text-easy" },
  wrong_answer: { label: "Wrong Answer", tone: "text-hard" },
  time_limit: { label: "Time Limit", tone: "text-medium" },
  runtime_error: { label: "Run Time Error", tone: "text-violet" },
  compile_error: { label: "Compile Error", tone: "text-hard" },
};
const LANG: Record<string, string> = { cpp: "C++", c: "C", java: "Java", python: "Python" };

// Must match the flood guards in supabase/migrations/0005_practice.sql.
const LIMITS = { perMinute: 30, perPersonMinute: 10, perDay: 1500 };

const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: CLUB_TIMEZONE });

/** Peak and average per bucket, counting only buckets that had at least one submission. */
function usage(keys: string[]) {
  const m = new Map<string, number>();
  for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
  const peak = Math.max(0, ...m.values());
  const peakKey = [...m.entries()].find(([, n]) => n === peak)?.[0] ?? "";
  return { peak, peakKey, avg: m.size ? keys.length / m.size : 0 };
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-CA", { timeZone: CLUB_TIMEZONE, dateStyle: "medium", timeStyle: "short" });

/** Admin → Practice: every "Try it yourself" submission, newest first or ranked by speed. */
export function PracticeLog() {
  const db = getAdminDb();
  const [rows, setRows] = useState<Submission[] | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState<"newest" | "fastest">("newest");
  const [query, setQuery] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    db.from("practice_submissions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(2000)
      .then(({ data, error }) => {
        if (!active) return;
        setError(error ? error.message : "");
        if (!error) setRows(data as Submission[]);
      });
    return () => {
      active = false;
    };
  }, [db, reloadKey]);

  const stats = useMemo(() => {
    const all = rows ?? [];
    const accepted = all.filter((r) => r.verdict === "accepted");
    return {
      total: all.length,
      people: new Set(all.map((r) => r.uwin_id)).size,
      accepted: accepted.length,
      solvers: new Set(accepted.map((r) => r.uwin_id)).size,
    };
  }, [rows]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = (rows ?? []).filter((r) => !q || r.uwin_id.includes(q));
    if (view === "fastest") {
      // Each person's fastest Accepted, ranked by time, then memory, then who got there first.
      const best = new Map<string, Submission>();
      const better = (a: Submission, b: Submission) =>
        (a.time_ms ?? 1e9) - (b.time_ms ?? 1e9) || (a.memory_kb ?? 1e9) - (b.memory_kb ?? 1e9) || a.created_at.localeCompare(b.created_at);
      for (const r of list) {
        if (r.verdict !== "accepted") continue;
        const cur = best.get(r.uwin_id);
        if (!cur || better(r, cur) < 0) best.set(r.uwin_id, r);
      }
      list = [...best.values()].sort(better);
    }
    return list;
  }, [rows, view, query]);

  // How close real traffic gets to each flood-guard limit, to know when to raise one.
  const load = useMemo(() => {
    const all = rows ?? [];
    const minute = (iso: string) => iso.slice(0, 16); // calendar minute (UTC)
    return {
      overall: usage(all.map((r) => minute(r.created_at))),
      person: usage(all.map((r) => `${r.uwin_id} ${minute(r.created_at)}`)),
      day: usage(all.map((r) => dayKey(r.created_at))),
    };
  }, [rows]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) m.set(r.uwin_id, (m.get(r.uwin_id) ?? 0) + 1);
    return m;
  }, [rows]);

  if (error) return <p className="text-sm text-hard">Couldn&apos;t load submissions: {error}</p>;
  if (!rows) return <p className="font-mono text-sm text-muted">Loading…</p>;

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Submissions", stats.total],
          ["People", stats.people],
          ["Accepted", stats.accepted],
          ["People who solved it", stats.solvers],
        ].map(([label, n]) => (
          <div key={label} className="rounded-lg border border-border bg-surface p-4">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 font-mono text-2xl font-bold">{n}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="limit-usage">
        <h2 id="limit-usage" className="text-sm font-semibold">
          Spam limits: how close real use gets
        </h2>
        <p className="mt-1 text-xs text-muted">
          Busiest moment so far vs the limit. If a bar turns orange or red, the limit may be stopping real people: ask to raise it.
          Averages count only minutes (or days) that had submissions.
          {rows.length >= 2000 ? " Based on the latest 2,000 submissions." : ""}
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <Meter
            label="Everyone, per minute"
            limit={LIMITS.perMinute}
            peak={load.overall.peak}
            avg={load.overall.avg}
            unit="a minute"
          />
          <Meter
            label="One person, per minute"
            limit={LIMITS.perPersonMinute}
            peak={load.person.peak}
            avg={load.person.avg}
            unit="a minute"
            note={load.person.peak ? `Busiest: ${load.person.peakKey.split(" ")[0]}` : undefined}
          />
          <Meter
            label="Everyone, per day"
            limit={LIMITS.perDay}
            peak={load.day.peak}
            avg={load.day.avg}
            unit="a day"
            note={load.day.peak ? `Busiest day: ${load.day.peakKey}` : undefined}
          />
        </div>
      </section>

      <div className="flex flex-wrap items-end gap-3">
        <div role="group" aria-label="View" className="inline-flex rounded-lg border border-border bg-surface p-1">
          {(
            [
              ["newest", "Newest first"],
              ["fastest", "Fastest (Accepted)"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={view === k}
              onClick={() => setView(k)}
              className="rounded-md px-3 py-1.5 font-mono text-xs text-muted aria-pressed:bg-accent-soft aria-pressed:text-fg"
            >
              {label}
            </button>
          ))}
        </div>
        <label className="min-w-48 flex-1">
          <span className="sr-only">Search by UWin ID</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search UWin ID" className={`${inputClass} mt-0`} />
        </label>
        <button type="button" onClick={() => setReloadKey((k) => k + 1)} className={secondaryBtn}>
          Refresh
        </button>
      </div>

      {shown.length === 0 ? (
        <p className="border-y border-border py-6 text-sm text-muted">
          {rows.length === 0 ? "No submissions yet." : view === "fastest" ? "No Accepted submissions match." : "No matches."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface font-mono text-xs text-muted">
              <tr>
                {view === "fastest" && <th className="px-3 py-2">#</th>}
                <th className="px-3 py-2">When</th>
                <th className="px-3 py-2">UWin ID</th>
                <th className="px-3 py-2">Language</th>
                <th className="px-3 py-2">Verdict</th>
                <th className="px-3 py-2 text-right">Time</th>
                <th className="px-3 py-2 text-right">Memory</th>
                <th className="px-3 py-2 text-right">Their submissions</th>
                <th className="px-3 py-2">Submission ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((r, i) => (
                <tr key={r.id}>
                  {view === "fastest" && <td className="px-3 py-2 font-mono font-bold">{i + 1}</td>}
                  <td className="px-3 py-2 whitespace-nowrap text-muted">{when(r.created_at)}</td>
                  <td className="px-3 py-2 font-mono">{r.uwin_id}</td>
                  <td className="px-3 py-2">{LANG[r.language] ?? r.language}</td>
                  <td className={`px-3 py-2 whitespace-nowrap ${VERDICT[r.verdict]?.tone ?? ""}`}>
                    {VERDICT[r.verdict]?.label ?? r.verdict}
                    <span className="text-muted">
                      {" "}
                      {r.tests_passed}/{r.tests_total}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{r.time_ms == null ? "—" : `${r.time_ms} ms`}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {r.memory_kb == null ? "—" : `${(r.memory_kb / 1024).toFixed(1)} MB`}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{counts.get(r.uwin_id)}</td>
                  <td className="px-3 py-2 font-mono text-xs text-muted" title={r.id}>
                    {r.id.slice(0, 8)}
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

function Meter({
  label,
  limit,
  peak,
  avg,
  unit,
  note,
}: {
  label: string;
  limit: number;
  peak: number;
  avg: number;
  unit: string;
  note?: string;
}) {
  const share = Math.min(1, peak / limit);
  const tone = share >= 0.9 ? "bg-hard" : share >= 0.6 ? "bg-medium" : "bg-easy";
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-mono text-sm">
        <span className="text-2xl font-bold">{peak.toLocaleString()}</span>
        <span className="text-muted"> / {limit.toLocaleString()} limit</span>
      </p>
      <div
        role="meter"
        aria-label={`${label}: busiest ${peak} of ${limit}`}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(peak, limit)}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-border"
      >
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${share * 100}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">
        Busiest so far · average {avg >= 10 ? Math.round(avg).toLocaleString() : avg.toFixed(1)} {unit}
        {note ? ` · ${note}` : ""}
      </p>
    </div>
  );
}
