"use client";

import { useEffect, useState } from "react";

import { getOpenCheckin, type OpenCheckin } from "./attendance";

/**
 * Which event (if any) has check-in open right now. Checks every 20 seconds,
 * so pressing Start in admin shows up on the page without a reload.
 * undefined = not known yet, null = nothing open.
 */
export function useOpenCheckin(): OpenCheckin | null | undefined {
  const [open, setOpen] = useState<OpenCheckin | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    const load = () =>
      getOpenCheckin()
        .then((c) => active && setOpen(c))
        .catch(() => active && setOpen((prev) => prev ?? null));
    load();
    const t = setInterval(load, 20_000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);
  return open;
}
