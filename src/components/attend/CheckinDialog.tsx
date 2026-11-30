"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { getOpenCheckin, startCheckin, submitCheckin, type OpenCheckin } from "@/lib/attendance";
import { inputClass, labelClass, primaryBtn } from "../admin/styles";
import { CloseIcon } from "../icons";
import { Modal } from "./Modal";
import { NotMemberChoice } from "./NotMemberChoice";
import { Verdict } from "./Verdict";

/* ------------------------- ticket (from the room code) ------------------------- */

const TICKET_KEY = "cpc-checkin-ticket";
type Ticket = { ticket: string; eventId: string; expires: number };

function loadTicket(): Ticket | null {
  try {
    const t = JSON.parse(sessionStorage.getItem(TICKET_KEY) ?? "null") as Ticket | null;
    return t && t.expires > Date.now() ? t : null;
  } catch {
    return null;
  }
}
function saveTicket(t: Ticket | null) {
  try {
    if (t) sessionStorage.setItem(TICKET_KEY, JSON.stringify(t));
    else sessionStorage.removeItem(TICKET_KEY);
  } catch {
    /* storage blocked: the ticket lives only in memory */
  }
}

/* ------------- draft: what they typed, kept in this tab for 5 minutes ------------- */

const DRAFT_KEY = "cpc-checkin-draft";
const DRAFT_MINUTES = 5;
type Details = { fullName: string; email: string; displayName: string; note: string };
const EMPTY: Details = { fullName: "", email: "", displayName: "", note: "" };

function loadDraft(): Details {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null") as { at: number; details: Details } | null;
    if (d && Date.now() - d.at < DRAFT_MINUTES * 60_000) return { ...EMPTY, ...d.details };
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* storage blocked */
  }
  return EMPTY;
}
function saveDraft(details: Details | null) {
  try {
    if (details && Object.values(details).some((v) => v.trim()))
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ at: Date.now(), details }));
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* storage blocked */
  }
}

type Outcome =
  | { kind: "accepted"; displayName: string; guest: boolean }
  | { kind: "already" }
  | { kind: "error"; verdict: string; message: string; tone: "error" | "warn" };

/**
 * Check-in pop-up, mounted each time it opens. Tapping outside doesn't close
 * it; X or Esc does, and what was typed comes back if it's reopened within
 * 5 minutes (same browser tab).
 */
export function CheckinDialog({
  onClose,
  checkin,
  code,
}: {
  onClose: () => void;
  checkin: OpenCheckin;
  /** Room code from the QR link, traded for a ticket when the pop-up opens. */
  code?: string | null;
}) {
  const ids = useId();
  const [ticket, setTicket] = useState<Ticket | null>(loadTicket);
  const [codeError, setCodeError] = useState<{ verdict: string; message: string } | null>(null);
  const [checkingCode, setCheckingCode] = useState(() => Boolean(code) && !loadTicket());
  const [details, setDetails] = useState<Details>(loadDraft);
  const [sending, setSending] = useState(false);
  const [notMember, setNotMember] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const traded = useRef(false);

  // A code from the room QR is traded for a ticket once.
  useEffect(() => {
    if (!checkingCode || !code || traded.current) return;
    traded.current = true;
    trade(code).finally(() => setCheckingCode(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update(field: keyof Details, value: string) {
    setDetails((d) => {
      const next = { ...d, [field]: value };
      saveDraft(next);
      return next;
    });
  }

  async function trade(raw: string) {
    setCodeError(null);
    try {
      const res = await startCheckin(raw);
      if (res.status === "ok") {
        const now = await getOpenCheckin();
        const t = { ticket: res.ticket, eventId: now?.event_id ?? checkin.event_id, expires: Date.now() + 14 * 60_000 };
        saveTicket(t);
        setTicket(t);
      } else if (res.status === "wrong_code") {
        setCodeError({ verdict: "Wrong Answer", message: "That code didn't match. Codes change every 30 seconds, so check the screen and try again." });
      } else if (res.status === "closed") {
        setCodeError({ verdict: "Time Limit Exceeded", message: "Check-in isn't open right now." });
      } else {
        setCodeError({ verdict: "Busy", message: "Too many attempts right now. Wait a moment and try again." });
      }
    } catch (e) {
      setCodeError({ verdict: "Runtime Error", message: (e as Error).message });
    }
  }

  async function send(asGuest: boolean) {
    if (!ticket) return;
    setSending(true);
    try {
      const res = await submitCheckin({ ticket: ticket.ticket, ...details, asGuest });
      switch (res.status) {
        case "accepted":
          saveTicket(null);
          saveDraft(null);
          setTicket(null);
          setNotMember(false);
          setDetails(EMPTY);
          setOutcome({ kind: "accepted", displayName: res.display_name ?? "", guest: Boolean(res.guest) });
          break;
        case "already":
          setNotMember(false);
          setOutcome({ kind: "already" });
          break;
        case "not_member":
          setNotMember(true);
          break;
        case "closed":
          setNotMember(false);
          setOutcome({ kind: "error", tone: "warn", verdict: "Time Limit Exceeded", message: "Check-in for this event has closed." });
          break;
        case "busy":
          setOutcome({ kind: "error", tone: "warn", verdict: "Busy", message: "Lots of people are checking in. Please try again in a moment." });
          break;
        default: // bad_ticket, too_many
          saveTicket(null);
          setTicket(null);
          setNotMember(false);
          setOutcome({ kind: "error", tone: "warn", verdict: "Time Limit Exceeded", message: "Your check-in has expired. Enter the code on the screen again." });
      }
    } catch (e) {
      setNotMember(false);
      setOutcome({ kind: "error", tone: "error", verdict: "Compilation Error", message: (e as Error).message });
    } finally {
      setSending(false);
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setOutcome(null);
    send(false);
  }

  const hasTicket = ticket && ticket.eventId === checkin.event_id;
  const headingId = `${ids}-title`;

  return (
    <Modal open onClose={onClose} labelledBy={headingId}>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close. What you typed is kept for 5 minutes."
        className="absolute top-3 right-3 inline-flex size-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-fg/10 hover:text-fg"
      >
        <CloseIcon className="size-5" />
      </button>

      {notMember ? (
        <NotMemberChoice
          headingId={headingId}
          fullName={details.fullName}
          email={details.email}
          returnTo="/events?checkin=1"
          returnLabel="Back to check-in"
          busy={sending}
          onGuest={() => send(true)}
          onCancel={() => setNotMember(false)}
        />
      ) : (
        <>
          <p className="flex items-center gap-2 pr-10 text-sm font-semibold text-easy">
            <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-easy motion-reduce:animate-none" />
            Check-in is open
          </p>
          <h2 id={headingId} className="condensed mt-2 pr-10 text-3xl font-bold">
            {checkin.title}
          </h2>
          <p className="mt-1 text-sm text-muted">{checkin.room}</p>

          <div className="mt-6 grid gap-5">
            {outcome?.kind === "accepted" ? (
              <Verdict tone="ok" verdict="Accepted ✓">
                You&apos;re checked in{outcome.guest ? " as a guest" : ""}. You&apos;ll show on the screen in the room as{" "}
                <strong>{outcome.displayName}</strong>.
                {outcome.guest && (
                  <span className="mt-2 block text-muted">
                    Enjoyed it? <a href="/join" className="text-accent underline underline-offset-4">Become a member</a>.
                  </span>
                )}
              </Verdict>
            ) : outcome?.kind === "already" ? (
              <Verdict tone="ok" verdict="Already Accepted">
                You&apos;re already checked in for this event.
              </Verdict>
            ) : checkingCode ? (
              <p className="text-sm text-muted">Checking the room code…</p>
            ) : !hasTicket ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  trade(String(new FormData(e.currentTarget).get("code") ?? ""));
                }}
                className="grid gap-4"
              >
                <div>
                  <label htmlFor={`${ids}-code`} className={labelClass}>
                    Room code
                  </label>
                  <input
                    id={`${ids}-code`}
                    name="code"
                    required
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={7}
                    placeholder="e.g. K7QXP"
                    className={`${inputClass} font-mono text-lg uppercase tracking-[0.3em]`}
                  />
                  <p className="mt-1 text-xs text-muted">Scan the QR code on the screen, or type the 5-character code shown under it.</p>
                </div>
                {codeError && (
                  <Verdict tone="error" verdict={codeError.verdict}>
                    {codeError.message}
                  </Verdict>
                )}
                {outcome?.kind === "error" && (
                  <Verdict tone={outcome.tone} verdict={outcome.verdict}>
                    {outcome.message}
                  </Verdict>
                )}
                <button type="submit" className={primaryBtn}>
                  Continue
                </button>
              </form>
            ) : (
              <form onSubmit={onSubmit} className="grid gap-4">
                <div>
                  <label htmlFor={`${ids}-name`} className={labelClass}>
                    Full name
                  </label>
                  <input
                    id={`${ids}-name`}
                    required
                    maxLength={100}
                    autoComplete="name"
                    value={details.fullName}
                    onChange={(e) => update("fullName", e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor={`${ids}-email`} className={labelClass}>
                    Email
                  </label>
                  <input
                    id={`${ids}-email`}
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    value={details.email}
                    onChange={(e) => update("email", e.target.value)}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-muted">Members: use the email you signed up with.</p>
                </div>
                <div>
                  <label htmlFor={`${ids}-display`} className={labelClass}>
                    What should we show on screen? <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id={`${ids}-display`}
                    maxLength={30}
                    autoComplete="nickname"
                    placeholder="Leave blank for a random anonymous name"
                    value={details.displayName}
                    onChange={(e) => update("displayName", e.target.value)}
                    aria-describedby={`${ids}-display-help`}
                    className={inputClass}
                  />
                  <p id={`${ids}-display-help`} className="mt-1 text-xs text-medium">
                    ⚠ This appears on the projector screen in the room. Keep it friendly: inappropriate names will be removed.
                  </p>
                </div>
                <div>
                  <label htmlFor={`${ids}-note`} className={labelClass}>
                    Note for the presenter <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <textarea
                    id={`${ids}-note`}
                    rows={3}
                    maxLength={300}
                    placeholder="Anything you'd like covered today?"
                    value={details.note}
                    onChange={(e) => update("note", e.target.value)}
                    aria-describedby={`${ids}-note-help`}
                    className={`${inputClass} resize-y`}
                  />
                  <p id={`${ids}-note-help`} className="mt-1 flex justify-between gap-3 text-xs text-muted">
                    <span>Only the club&apos;s executives see this.</span>
                    <span aria-hidden="true">{details.note.length}/300</span>
                  </p>
                </div>
                {outcome?.kind === "error" && (
                  <Verdict tone={outcome.tone} verdict={outcome.verdict}>
                    {outcome.message}
                  </Verdict>
                )}
                <button type="submit" disabled={sending} className={primaryBtn}>
                  {sending ? "Checking in…" : "Check in"}
                </button>
                <p className="text-xs text-muted">
                  Your name, email and note are only visible to the club&apos;s executives. If you close this by mistake, what
                  you typed is kept in this tab for 5 minutes.
                </p>
              </form>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
