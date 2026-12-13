"use client";

import { useEffect, useState } from "react";

import { getAdminDb } from "@/lib/supabase/clients";
import { CLUB_TIMEZONE } from "@/lib/time";
import { primaryBtn, secondaryBtn } from "./styles";

type NextEvent = { id: string; title: string; room: string; starts_at: string; ends_at: string; published: boolean };
type Signup = { id: string; full_name: string; email: string; created_at: string };

type Data = {
  members: number | null;
  newThisWeek: number | null;
  next: NextEvent | null;
  rsvps: number | null;
  live: boolean;
  practiceThisWeek: number | null;
  recent: Signup[];
};

const when = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-CA", { timeZone: CLUB_TIMEZONE, ...opts });

/** Admin home: what's happening next and what changed recently. */
export function Overview({ go }: { go: (section: string) => void }) {
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    const db = getAdminDb();
    const now = new Date().toISOString();
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
    let active = true;
    (async () => {
      const [members, fresh, next, practice, recent] = await Promise.all([
        db.from("members").select("id", { count: "exact", head: true }),
        db.from("members").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
        db.from("events").select("id, title, room, starts_at, ends_at, published").gte("ends_at", now).order("starts_at").limit(1).maybeSingle(),
        db.from("practice_submissions").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
        db.from("members").select("id, full_name, email, created_at").order("created_at", { ascending: false }).limit(5),
      ]);
      const ev = (next.data as NextEvent | null) ?? null;
      const rsvps = ev ? await db.from("rsvps").select("id", { count: "exact", head: true }).eq("event_id", ev.id) : null;
      if (!active) return;
      setData({
        members: members.count,
        newThisWeek: fresh.count,
        next: ev,
        rsvps: rsvps?.count ?? null,
        live: !!ev && Date.parse(ev.starts_at) <= Date.now(),
        practiceThisWeek: practice.count,
        recent: (recent.data as Signup[] | null) ?? [],
      });
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!data) return <p className="font-mono text-sm text-muted">Loading…</p>;
  const ev = data.next;
  const live = data.live;

  return (
    <div className="flex flex-col gap-8">
      {/* next event */}
      <section aria-labelledby="ov-next" className="rounded-lg border border-border bg-surface p-5">
        <h2 id="ov-next" className="text-xs font-medium text-muted">
          {live ? "Happening now" : "Next event"}
        </h2>
        {ev ? (
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xl font-semibold">
                {ev.title}
                {!ev.published && <span className="ml-2 align-middle font-mono text-xs text-muted">(draft, not on the site)</span>}
              </p>
              <p className="mt-1 text-sm text-muted">
                {when(ev.starts_at, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} ·{" "}
                {ev.room} · {data.rsvps ?? 0} RSVP{data.rsvps === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => go("rsvps")} className={secondaryBtn}>
                See RSVPs
              </button>
              <a href={`/admin/present?event=${ev.id}`} target="_blank" rel="noopener" className={primaryBtn}>
                Run event ↗
              </a>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-muted">No upcoming events.</p>
            <button type="button" onClick={() => go("events")} className={secondaryBtn}>
              Add an event
            </button>
          </div>
        )}
      </section>

      {/* numbers */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {(
          [
            ["Members", data.members, "members"],
            ["Joined this week", data.newThisWeek, "members"],
            ["Practice submissions this week", data.practiceThisWeek, "practice"],
          ] as const
        ).map(([label, n, to]) => (
          <button
            key={label}
            type="button"
            onClick={() => go(to)}
            className="rounded-lg border border-border bg-surface p-4 text-left transition-colors hover:border-accent"
          >
            <span className="block text-xs text-muted">{label}</span>
            <span className="mt-1 block font-mono text-2xl font-bold">{n ?? "—"}</span>
          </button>
        ))}
      </div>

      {/* recent sign-ups */}
      <section aria-labelledby="ov-recent">
        <div className="flex items-center justify-between gap-3">
          <h2 id="ov-recent" className="text-sm font-semibold">
            Latest sign-ups
          </h2>
          <button type="button" onClick={() => go("members")} className="text-xs text-accent underline-offset-4 hover:underline">
            All members →
          </button>
        </div>
        {data.recent.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No sign-ups yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-surface">
            {data.recent.map((m) => (
              <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
                <span>
                  {m.full_name} <span className="font-mono text-xs text-muted">{m.email}</span>
                </span>
                <span className="text-xs text-muted">{when(m.created_at, { month: "short", day: "numeric" })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
