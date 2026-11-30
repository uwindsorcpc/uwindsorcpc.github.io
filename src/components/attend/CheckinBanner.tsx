"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useOpenCheckin } from "@/lib/useOpenCheckin";

/** Thin bar on every page while an event's check-in is open. */
export function CheckinBanner() {
  const pathname = usePathname();
  const open = useOpenCheckin();

  // The Events page has its own Check in button.
  if (!open || pathname === "/events") return null;

  return (
    <div className="border-b border-accent/40 bg-accent-soft px-4 py-2 text-center text-sm">
      <span aria-hidden="true" className="mr-2 inline-block size-2 animate-pulse rounded-full bg-accent motion-reduce:animate-none" />
      Check-in is open for <strong>{open.title}</strong>.{" "}
      <Link href="/events?checkin=1" className="font-semibold text-accent underline underline-offset-4">
        Check in
      </Link>
    </div>
  );
}
