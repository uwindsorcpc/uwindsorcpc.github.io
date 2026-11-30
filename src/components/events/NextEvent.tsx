"use client";

import Link from "next/link";

import { useNowEverySecond } from "@/lib/clock";
import { fetchEvents } from "@/lib/db/queries";
import type { ClubEvent } from "@/lib/db/types";
import { useLive } from "@/lib/db/useLive";
import { useOpenCheckin } from "@/lib/useOpenCheckin";
import { primaryBtn } from "../admin/styles";
import { EventCard } from "./EventCard";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [
    { label: "days", value: Math.floor(s / 86400) },
    { label: "hrs", value: Math.floor((s % 86400) / 3600) },
    { label: "min", value: Math.floor((s % 3600) / 60) },
    { label: "sec", value: s % 60 },
  ];
}

/** "Starts in 02 days 03 hrs…" for an event, or "Happening now" once it has started. */
export function Countdown({ event, builtAt, size = "lg" }: { event: ClubEvent; builtAt: number; size?: "lg" | "md" }) {
  const liveNow = useNowEverySecond();
  const now = liveNow ?? builtAt;
  const live = event.startMs <= now;
  return (
    <div>
      <p className="text-muted">{live ? "Happening now. Come join us." : "Starts in"}</p>
      {!live && (
        <div role="timer" aria-label={`Countdown to ${event.title}`} className="mt-2 flex flex-wrap gap-x-7 gap-y-2">
          {parts(event.startMs - now).map((p) => (
            <div key={p.label} className="flex items-baseline gap-1.5">
              <span className={`headline tabular-nums ${size === "lg" ? "text-6xl sm:text-7xl" : "text-5xl sm:text-6xl"}`}>
                {liveNow === null ? "--" : String(p.value).padStart(2, "0")}
              </span>
              <span className="text-sm text-muted">{p.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Home page card: the next event plus a live countdown to its start. */
export function NextEvent({ events: initial, builtAt }: { events: ClubEvent[]; builtAt: number }) {
  const events = useLive(fetchEvents, initial);
  const liveNow = useNowEverySecond();
  const now = liveNow ?? builtAt;
  const open = useOpenCheckin();
  const next = (open && events.find((e) => e.id === open.event_id)) || events.find((e) => e.endMs > now);

  if (!next) {
    return (
      <div className="border-y border-border py-8">
        <p className="text-lg font-semibold">No events scheduled right now.</p>
        <p className="mt-2 text-sm text-muted">
          <Link href="/join" className="text-accent underline underline-offset-4">
            Become a member
          </Link>{" "}
          to hear about the next one first.
        </p>
      </div>
    );
  }

  const live = next.startMs <= now;
  const checkinOpen = open?.event_id === next.id;

  return (
    <div>
      <div className="border-b border-border pb-6">
        <Countdown event={next} builtAt={builtAt} />
      </div>
      <EventCard
        event={next}
        status={live ? "live" : undefined}
        footer={
          checkinOpen ? (
            <Link href="/events?checkin=1" className={`${primaryBtn} px-3 py-1.5 text-xs`}>
              Check in
            </Link>
          ) : undefined
        }
      />
    </div>
  );
}
