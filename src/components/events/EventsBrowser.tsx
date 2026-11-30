"use client";

import { useEffect, useState } from "react";

import { useNowEveryMinute } from "@/lib/clock";
import { fetchEvents } from "@/lib/db/queries";
import type { ClubEvent, EventType } from "@/lib/db/types";
import { useLive } from "@/lib/db/useLive";
import { getRsvpCounts } from "@/lib/attendance";
import { useOpenCheckin } from "@/lib/useOpenCheckin";
import { primaryBtn } from "../admin/styles";
import { CheckinDialog } from "../attend/CheckinDialog";
import { RsvpButton } from "../attend/RsvpButton";
import { SectionHeading } from "../ui";
import { EventCard } from "./EventCard";
import { Countdown } from "./NextEvent";

const FILTERS: ("all" | EventType)[] = ["all", "practice", "contest", "workshop"];

/**
 * The Events page. The next event sits on top with a countdown and a Check in
 * button, which turns on when an admin starts check-in. Below it: the other
 * upcoming events, then past ones. Splits use the visitor's clock, so the page
 * stays correct between deploys; `builtAt` is used for the static HTML.
 */
export function EventsBrowser({ events: initial, builtAt }: { events: ClubEvent[]; builtAt: number }) {
  const events = useLive(fetchEvents, initial);
  const counts = useLive(getRsvpCounts, {});
  const now = useNowEveryMinute() ?? builtAt;
  const open = useOpenCheckin();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  // Check-in pop-up. The room QR opens /events?c=CODE; other buttons use ?checkin=1.
  // Read once in the browser (the static HTML never depends on it).
  const [link, setLink] = useState(() => {
    if (typeof window === "undefined") return null;
    const q = new URLSearchParams(window.location.search);
    return q.has("c") || q.has("checkin") ? { code: q.get("c") } : null;
  });
  const [dialogOpen, setDialogOpen] = useState(false);

  // Remove the code from the address bar so it isn't shared by accident.
  useEffect(() => {
    if (link) window.history.replaceState(null, "", window.location.pathname);
  }, [link]);

  const showDialog = Boolean(open) && (dialogOpen || Boolean(link));
  const closeDialog = () => {
    setDialogOpen(false);
    setLink(null);
  };

  // On top: the event with check-in open, otherwise the next one that hasn't ended.
  const top = (open && events.find((e) => e.id === open.event_id)) || events.find((e) => e.endMs > now);
  const checkinOpen = Boolean(open && (!top || top.id === open.event_id));

  const shown = (filter === "all" ? events : events.filter((e) => e.type === filter)).filter((e) => e.id !== top?.id);
  const upcoming = shown.filter((e) => e.endMs > now);
  const past = shown.filter((e) => e.endMs <= now).reverse();

  const checkinButton = (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={!checkinOpen}
        onClick={() => setDialogOpen(true)}
        className={`${primaryBtn} px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50`}
      >
        Check in
      </button>
      {!checkinOpen && (
        <span className="text-sm text-muted">
          {top && top.startMs <= now ? "Check-in opens soon." : "Check-in opens when the event starts."}
        </span>
      )}
    </div>
  );

  return (
    <>
      {(top || open) && (
        <section aria-labelledby="next-up" className="mb-16 rounded-lg border border-border bg-surface p-6 sm:p-8">
          <h2 id="next-up" className="condensed text-sm font-semibold tracking-wide text-accent uppercase">
            {checkinOpen ? "Check-in is open" : "Next up"}
          </h2>
          {top ? (
            <>
              <div className="mt-3 border-b border-border pb-6">
                <Countdown event={top} builtAt={builtAt} size="md" />
              </div>
              <EventCard
                event={top}
                status={top.startMs <= now ? "live" : undefined}
                footer={
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                    {checkinButton}
                    {top.startMs > now && <RsvpButton event={top} going={counts[top.id]} />}
                  </div>
                }
              />
            </>
          ) : (
            open && (
              <div className="mt-3">
                <p className="text-xl font-semibold">{open.title}</p>
                <p className="mt-1 mb-4 text-muted">{open.room}</p>
                {checkinButton}
              </div>
            )
          )}
        </section>
      )}

      {open && showDialog && <CheckinDialog onClose={closeDialog} checkin={open} code={link?.code} />}

      <div role="group" aria-label="Filter events by type" className="mb-10 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className="rounded-full border border-border px-4 py-1.5 text-sm capitalize text-muted transition-colors hover:text-fg aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-bg"
          >
            {f}
          </button>
        ))}
      </div>

      <section aria-labelledby="upcoming" className="mb-16">
        <SectionHeading id="upcoming">Upcoming</SectionHeading>
        {upcoming.length ? (
          <ul className="divide-y divide-border border-y border-border">
            {upcoming.map((e) => (
              <li key={e.id}>
                <EventCard
                  event={e}
                  status={e.startMs <= now ? "live" : undefined}
                  footer={e.startMs > now ? <RsvpButton event={e} going={counts[e.id]} /> : undefined}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-y border-border py-8 text-muted">
            No {top ? "other " : ""}upcoming {filter === "all" ? "events" : `${filter} events`} scheduled yet. New events are posted here as soon as they are planned.
          </p>
        )}
      </section>

      <section aria-labelledby="past">
        <SectionHeading id="past">Past events</SectionHeading>
        {past.length ? (
          <ul className="divide-y divide-border border-y border-border">
            {past.map((e) => (
              <li key={e.id}>
                <EventCard event={e} status="past" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Nothing here yet.</p>
        )}
      </section>
    </>
  );
}
