"use client";

import { useEffect, useId, useRef, useState } from "react";

import { getAdminDb } from "@/lib/supabase/clients";
import { REMEMBER_DAYS, readSessionPolicy, startSessionPolicy, type SessionPolicy } from "@/lib/supabase/adminSession";
import { CloseIcon } from "../icons";
import { inputClass, primaryBtn } from "./styles";

/**
 * Small panel in the bottom-right corner (like a chat window). Keeps this
 * device signed in for another 7 days from now, but only after a fresh code
 * from the authenticator app, so someone else at this computer can't.
 */
export function ExtendSession({ onClose, onExtended }: { onClose: () => void; onExtended: (p: SessionPolicy) => void }) {
  const ids = useId();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function verify() {
    setError("");
    setBusy(true);
    try {
      const db = getAdminDb();
      const { data } = await db.auth.mfa.listFactors();
      const factor = data?.totp?.[0];
      if (!factor) {
        setError("No authenticator is set up for this account.");
        return;
      }
      const { error } = await db.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
      if (error) {
        setError("That code didn't work. Wait for a new code and try again.");
        setCode("");
        input.current?.focus();
        return;
      }
      startSessionPolicy(true);
      const p = readSessionPolicy();
      if (p) onExtended(p);
      setDone(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      role="dialog"
      aria-labelledby={`${ids}-title`}
      className="fixed right-4 bottom-4 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-border bg-surface shadow-2xl"
    >
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 id={`${ids}-title`} className="flex items-center gap-2 text-sm font-semibold">
          <span aria-hidden="true" className="size-2 rounded-full bg-easy" />
          Extend session
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="inline-flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-fg/10 hover:text-fg"
        >
          <CloseIcon className="size-4" />
        </button>
      </header>

      <div className="p-4">
        {done ? (
          <>
            <p className="text-sm text-easy">✓ Verified. This device now stays signed in for {REMEMBER_DAYS} more days.</p>
            <button type="button" onClick={onClose} className={`${primaryBtn} mt-4 w-full`}>
              Done
            </button>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verify();
            }}
          >
            <label htmlFor={`${ids}-code`} className="block text-sm text-muted">
              Enter the 6-digit code from your authenticator app to stay signed in on this device for {REMEMBER_DAYS} days
              from now.
            </label>
            <input
              ref={input}
              id={`${ids}-code`}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              className={`${inputClass} text-center font-mono text-xl tracking-[0.4em]`}
            />
            {error && (
              <p role="alert" className="mt-2 text-sm text-hard">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy || code.length !== 6} className={`${primaryBtn} mt-4 w-full disabled:cursor-not-allowed`}>
              {busy ? "Verifying…" : "Verify and extend"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
