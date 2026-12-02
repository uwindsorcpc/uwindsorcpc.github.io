"use client";

import { useState } from "react";

import { getAdminDb } from "@/lib/supabase/clients";
import { secondaryBtn } from "./styles";

type Change = { name: string; email: string; from: string; to: string };
type Result = { scanned: number; changes: Change[] };

const RULES =
  "New: joined under 4 months ago. Regular: attended in the last month. Occasional: last attended 1–4 months ago. Inactive: nothing in 4+ months, or never attended.";

/** "Scan" button for Admin → Members: recounts attendance and sets every member's status. */
export function ScanMembers({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  async function scan() {
    setBusy(true);
    setError("");
    const { data, error } = await getAdminDb().rpc("scan_member_status");
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    setResult(data as Result);
    onDone();
  }

  const counts = result?.changes.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.to]: (acc[c.to] ?? 0) + 1 }), {});

  return (
    <>
      <button type="button" onClick={scan} disabled={busy} title={RULES} className={secondaryBtn}>
        {busy ? "Scanning…" : "Scan statuses"}
      </button>
      {(result || error) && (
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
          <p className="mt-3 text-xs text-muted">{RULES}</p>
        </div>
      )}
    </>
  );
}
