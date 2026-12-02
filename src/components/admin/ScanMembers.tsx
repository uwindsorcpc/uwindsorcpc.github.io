"use client";

import { useState } from "react";

import { getAdminDb } from "@/lib/supabase/clients";
import { secondaryBtn } from "./styles";

type Change = { name: string; email: string; from: string; to: string };
type Stale = { id: string; name: string; email: string; joined: string; last_attended: string | null };
type Result = { scanned: number; changes: Change[]; stale?: Stale[] };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { dateStyle: "medium" });

const RULES =
  "New: joined under 4 months ago. Regular: attended in the last month. Occasional: last attended 1–4 months ago. Inactive: nothing in 4+ months, or never attended.";

/** "Scan" button for Admin → Members: recounts attendance and sets every member's status. */
export function ScanMembers({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [removed, setRemoved] = useState<number | null>(null);

  async function scan() {
    setBusy(true);
    setError("");
    setRemoved(null);
    const { data, error } = await getAdminDb().rpc("scan_member_status");
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    setResult(data as Result);
    onDone();
  }

  /** Deletes the member records (past event check-ins stay as they are). */
  async function removeStale(stale: Stale[]) {
    const ok = window.confirm(
      `Permanently delete ${stale.length} member registration${stale.length === 1 ? "" : "s"} inactive for over 12 months?\n\n` +
        stale.map((m) => `• ${m.name} (${m.email})`).join("\n") +
        "\n\nThis can't be undone. Past event check-ins are kept.",
    );
    if (!ok) return;
    setBusy(true);
    const { error, count } = await getAdminDb()
      .from("members")
      .delete({ count: "exact" })
      .in(
        "id",
        stale.map((m) => m.id),
      );
    setBusy(false);
    if (error) {
      setError(`Couldn't remove them: ${error.message}`);
      return;
    }
    setRemoved(count ?? stale.length);
    setResult((r) => (r ? { ...r, stale: [] } : r));
    onDone();
  }

  const counts = result?.changes.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.to]: (acc[c.to] ?? 0) + 1 }), {});

  return (
    <>
      <button type="button" onClick={scan} disabled={busy} title={RULES} className={secondaryBtn}>
        {busy ? "Scanning…" : "Scan statuses"}
      </button>
      {(result || error || removed !== null) && (
        <div role="status" className="order-last w-full rounded-lg border border-border bg-surface p-4 text-sm">
          <div className="flex items-start justify-between gap-4">
            {error ? (
              <p className="text-hard">Scan failed: {error}</p>
            ) : (
              result && (
                <p>
                  Scanned {result.scanned} {result.scanned === 1 ? "member" : "members"}:{" "}
                  {result.changes.length === 0
                    ? "no changes."
                    : Object.entries(counts ?? {})
                        .map(([to, n]) => `${n} became ${to}`)
                        .join(", ") + "."}
                </p>
              )
            )}
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setError("");
              }}
              className="shrink-0 text-muted underline underline-offset-4 hover:text-fg"
            >
              Dismiss
            </button>
          </div>
          {result && result.changes.length > 0 && (
            <ul className="mt-3 max-h-60 divide-y divide-border overflow-y-auto border-t border-border">
              {result.changes.map((c) => (
                <li key={c.email} className="flex flex-wrap justify-between gap-x-4 py-2">
                  <span>
                    {c.name} <span className="font-mono text-xs text-muted">{c.email}</span>
                  </span>
                  <span className="font-mono text-xs">
                    {c.from} → <span className="text-accent">{c.to}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {result?.stale && result.stale.length > 0 && (
            <div className="mt-4 rounded-md border border-hard/40 bg-hard/5 p-3">
              <p className="font-semibold">
                {result.stale.length} {result.stale.length === 1 ? "registration has" : "registrations have"} been inactive
                for over 12 months
              </p>
              <ul className="mt-2 max-h-48 divide-y divide-border overflow-y-auto">
                {result.stale.map((m) => (
                  <li key={m.id} className="flex flex-wrap justify-between gap-x-4 py-1.5">
                    <span>
                      {m.name} <span className="font-mono text-xs text-muted">{m.email}</span>
                    </span>
                    <span className="font-mono text-xs text-muted">
                      {m.last_attended ? `last came ${day(m.last_attended)}` : `never came, joined ${day(m.joined)}`}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => removeStale(result.stale!)}
                disabled={busy}
                className="mt-3 inline-flex items-center rounded-md border border-hard/60 px-3 py-1.5 text-xs font-semibold text-hard transition-colors hover:bg-hard/10 disabled:opacity-60"
              >
                Remove {result.stale.length === 1 ? "this registration" : `these ${result.stale.length} registrations`}
              </button>
              <p className="mt-2 text-xs text-muted">Deletes their member record. Past event check-ins are kept.</p>
            </div>
          )}
          {removed !== null && <p className="mt-3 text-easy">Removed {removed} inactive registration{removed === 1 ? "" : "s"}.</p>}
          <p className="mt-3 text-xs text-muted">{RULES}</p>
        </div>
      )}
    </>
  );
}
