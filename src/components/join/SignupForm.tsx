"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { clearPrefill, readPrefill } from "@/lib/attendance";
import { publicDb } from "@/lib/supabase/clients";
import { isPlaceholder } from "@/lib/placeholder";
import { CheckIcon } from "../icons";

const YEARS = [
  ["1", "1st year"],
  ["2", "2nd year"],
  ["3", "3rd year"],
  ["4", "4th year"],
  ["5+", "5th year or later"],
  ["grad", "Graduate student"],
  ["other", "Other"],
] as const;

/** Furthest CS course reached. COMP-2540 only shows after 1st year. */
const COURSES = [
  ["1400_ip", "Taking COMP-1400"],
  ["1400_done", "Completed COMP-1400"],
  ["1410_ip", "Taking COMP-1410"],
  ["1410_done", "Completed COMP-1410"],
  ["2540_ip", "Taking COMP-2540"],
  ["2540_done", "Completed COMP-2540"],
] as const;

const EXPERIENCE = [
  ["none", "New to it"],
  ["beginner", "Beginner: a few problems solved"],
  ["intermediate", "Intermediate: know common algorithms"],
  ["advanced", "Advanced: competed before"],
] as const;

/** Where people practice most. "Other" opens a text box for the name. */
const PLATFORMS = [
  ["codeforces", "Codeforces"],
  ["leetcode", "LeetCode"],
  ["kattis", "Kattis"],
  ["neetcode", "NeetCode"],
  ["hackerrank", "HackerRank"],
  ["atcoder", "AtCoder"],
  ["other", "Other (I'll name it)"],
  ["not_yet", "I haven't started yet"],
] as const;

const GOALS = [
  ["interviews", "Technical interview prep"],
  ["problem_solving", "Better problem solving"],
  ["contests", "Programming contests (like ICPC)"],
  ["community", "Meeting people who like coding"],
  ["fun", "Just for fun"],
] as const;

const INTEREST = [
  ["yes", "Yes"],
  ["maybe", "Maybe"],
  ["no", "No"],
] as const;

const HEARD = [
  ["discord", "Discord"],
  ["instagram", "Instagram"],
  ["friend", "A friend"],
  ["poster", "A poster"],
  ["class", "A class or professor"],
  ["event", "One of our events"],
  ["other", "Other"],
] as const;

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "done"; returnTo?: string; returnLabel?: string }
  | { kind: "error"; message: string };

const input =
  "mt-1.5 w-full rounded-lg border border-border bg-bg px-3.5 py-2.5 text-fg placeholder:text-muted/70 focus:border-accent focus:outline-none";
const select = `${input} appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2024%2024'%20fill='none'%20stroke='%239d9d9d'%20stroke-width='2'%20stroke-linecap='round'%20stroke-linejoin='round'%3E%3Cpath%20d='m6%209%206%206%206-6'/%3E%3C/svg%3E")] bg-[length:1.1rem] bg-[right_0.85rem_center] bg-no-repeat pr-10 disabled:cursor-not-allowed disabled:opacity-60`;
const label = "block text-sm font-medium";
const Req = () => (
  <span className="text-hard" aria-hidden="true">
    *
  </span>
);
const Opt = () => <span className="font-normal text-muted">(optional)</span>;
const HANDLE = { pattern: "[A-Za-z0-9_.\\-]{2,40}", title: "Letters, numbers, dots, dashes or underscores" };

/**
 * One titled part of the form. A plain <div role="group"> rather than a grid
 * <fieldset>: some Android browsers draw grid fieldsets wrongly (content cut off).
 */
function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="border-t border-border pt-6">
      <h3 id={id} className="condensed text-xl font-bold">
        {title}
      </h3>
      <div className="mt-5 flex flex-col gap-5">{children}</div>
    </div>
  );
}

/** Member sign-up. Sends one row to the database through submit_signup(). */
export function SignupForm({ clubEmail }: { clubEmail: string }) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [major, setMajor] = useState<"" | "cs" | "non_cs">("");
  const [year, setYear] = useState("");
  const [course, setCourse] = useState("");
  const [platform, setPlatform] = useState("");
  const [goals, setGoals] = useState<string[]>([]);
  const [goalError, setGoalError] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const goalsRef = useRef<HTMLFieldSetElement>(null);

  const courses = year === "1" ? COURSES.filter(([v]) => !v.startsWith("2540")) : COURSES;
  const isGrad = year === "grad";

  // Coming from check-in or RSVP? Fill in the name and email they already typed.
  // (Handed over through session storage, never the URL.)
  useEffect(() => {
    const p = readPrefill();
    const form = formRef.current;
    if (!p || !form) return;
    const set = (name: string, value: string) => {
      const el = form.elements.namedItem(name);
      if (el instanceof HTMLInputElement && !el.value) el.value = value;
    };
    set("full_name", p.fullName);
    set("email", p.email);
  }, []);

  function onYear(v: string) {
    setYear(v);
    if (v === "1" && course.startsWith("2540")) setCourse("");
  }

  function toggleGoal(v: string) {
    setGoalError(false);
    setGoals((g) => (g.includes(v) ? g.filter((x) => x !== v) : [...g, v]));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (goals.length === 0) {
      setGoalError(true);
      goalsRef.current?.querySelector("input")?.focus();
      return;
    }
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();

    setStatus({ kind: "sending" });
    const { error } = await publicDb.rpc("submit_signup", {
      p_full_name: get("full_name"),
      p_email: get("email"),
      p_student_id: get("student_id").replace(/\s/g, ""),
      p_major: major,
      p_program: major === "non_cs" ? get("program") : "",
      p_year_of_study: year,
      p_course_progress: major === "cs" && !isGrad ? course : "",
      p_cs_experience: major === "non_cs" ? get("cs_experience") : "",
      p_experience: get("experience"),
      p_practice_platform: platform,
      p_practice_other: platform === "other" ? get("practice_other") : "",
      p_goals: goals,
      p_contest_interest: get("contest_interest"),
      p_codeforces_handle: get("codeforces_handle"),
      p_kattis_handle: get("kattis_handle"),
      p_leetcode_handle: get("leetcode_handle"),
      p_discord_username: get("discord_username"),
      p_heard_from: get("heard_from"),
      p_about: get("about"),
      p_consent: f.get("consent") === "on",
    });

    if (error) {
      setStatus({
        kind: "error",
        message:
          error.code === "53400"
            ? "Lots of people are signing up right now. Please try again in a minute."
            : error.code === "22023"
              ? error.message
              : "Something went wrong and your sign-up wasn't saved. Please check your details and try again.",
      });
      return;
    }
    const p = readPrefill();
    clearPrefill();
    setStatus({ kind: "done", returnTo: p?.returnTo, returnLabel: p?.returnLabel });
  }

  if (status.kind === "done") {
    return (
      <div role="status" className="rounded-lg border border-easy/50 bg-easy/10 p-6">
        <p className="flex items-center gap-2 text-lg font-semibold text-easy">
          <CheckIcon /> You&apos;re signed up!
        </p>
        <p className="mt-2 text-muted">Welcome to UWindsor CPC. Join the Discord next so you hear about every event.</p>
        {status.returnTo && (
          <Link href={status.returnTo} className="mt-4 inline-flex text-sm font-semibold text-accent underline underline-offset-4">
            ← {status.returnLabel ?? "Go back"}
          </Link>
        )}
      </div>
    );
  }

  const sending = status.kind === "sending";

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-8">
      <p className="-mb-4 text-sm text-muted">
        Fields marked <Req /> are required.
      </p>

      <Group title="About you">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="full_name" className={label}>
              Full name <Req />
            </label>
            <input id="full_name" name="full_name" required maxLength={100} autoComplete="name" className={input} />
          </div>
          <div>
            <label htmlFor="email" className={label}>
              Email <Req />
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              spellCheck={false}
              placeholder="you@uwindsor.ca"
              pattern="[^@\s]+@[Uu][Ww][Ii][Nn][Dd][Ss][Oo][Rr]\.[Cc][Aa]"
              title="Use your UWindsor email, ending in @uwindsor.ca"
              aria-describedby="email-help"
              className={input}
            />
            <p id="email-help" className="mt-1 text-xs text-muted">
              Use your UWindsor email (@uwindsor.ca).
            </p>
          </div>
          <div>
            <label htmlFor="student_id" className={label}>
              Student number <Req />
            </label>
            <input
              id="student_id"
              name="student_id"
              required
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              maxLength={12}
              pattern="\s*[0-9]{7,10}\s*"
              title="Your UWindsor student number, digits only"
              aria-describedby="student_id-help"
              className={input}
            />
            <p id="student_id-help" className="mt-1 text-xs text-muted">
              The number on your UWinCARD. We use it to confirm you&apos;re a UWindsor student.
            </p>
          </div>
        </div>

        <fieldset>
          <legend className={label}>
            Are you a Computer Science major? <Req />
          </legend>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
            {(
              [
                ["cs", "Yes, CS"],
                ["non_cs", "No, another program"],
              ] as const
            ).map(([v, l]) => (
              <label key={v} className="flex cursor-pointer items-center gap-2 py-1">
                <input
                  type="radio"
                  name="major"
                  value={v}
                  required
                  checked={major === v}
                  onChange={() => setMajor(v)}
                  className="size-4 accent-[var(--accent)]"
                />
                {l}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          {major === "non_cs" && (
            <div>
              <label htmlFor="program" className={label}>
                Your program <Opt />
              </label>
              <input id="program" name="program" maxLength={100} placeholder="e.g. Mechanical Engineering" className={input} />
            </div>
          )}
          <div>
            <label htmlFor="year_of_study" className={label}>
              Year
            </label>
            <select id="year_of_study" value={year} onChange={(e) => onYear(e.target.value)} className={select}>
              <option value="">Prefer not to say</option>
              {YEARS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Group>

      <Group title="Your background">
        {major === "cs" && (
          <div>
            <label htmlFor="course_progress" className={label}>
              How far are you in CS courses? {!isGrad && <Req />}
            </label>
            <select
              id="course_progress"
              required={!isGrad}
              disabled={isGrad}
              value={isGrad ? "na" : course}
              onChange={(e) => setCourse(e.target.value)}
              className={select}
            >
              {isGrad ? (
                <option value="na">Does not apply (graduate student)</option>
              ) : (
                <option value="" disabled>
                  Pick the furthest one
                </option>
              )}
              {courses.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        )}
        {major === "non_cs" && (
          <div>
            <label htmlFor="cs_experience" className={label}>
              Any CS courses or programming experience? <Req />
            </label>
            <textarea
              id="cs_experience"
              name="cs_experience"
              required
              rows={3}
              maxLength={1000}
              placeholder="e.g. Python in a first-year engineering course, a few personal projects…"
              className={`${input} resize-y`}
            />
          </div>
        )}
        {major === "" && <p className="text-sm text-muted">Pick CS or another program above first.</p>}

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="experience" className={label}>
              Competitive programming experience <Req />
            </label>
            <select id="experience" name="experience" required defaultValue="none" className={select}>
              {EXPERIENCE.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="practice_platform" className={label}>
              Where do you practice most? <Opt />
            </label>
            <select
              id="practice_platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className={select}
            >
              <option value="">Choose one</option>
              {PLATFORMS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
        {platform === "other" && (
          <div>
            <label htmlFor="practice_other" className={label}>
              Which site or app? <Req />
            </label>
            <input
              id="practice_other"
              name="practice_other"
              required
              autoFocus
              maxLength={60}
              autoComplete="off"
              placeholder="e.g. CSES, USACO Guide"
              className={input}
            />
          </div>
        )}
      </Group>

      <Group title="What you're here for">
        <fieldset ref={goalsRef} aria-describedby={goalError ? "goals-error" : undefined}>
          <legend className={label}>
            Your goals <Req /> <span className="font-normal text-muted">(pick any)</span>
          </legend>
          <div className="mt-2 grid gap-1 sm:grid-cols-2">
            {GOALS.map(([v, l]) => (
              <label key={v} className="flex cursor-pointer items-center gap-2.5 py-1.5">
                <input
                  type="checkbox"
                  checked={goals.includes(v)}
                  onChange={() => toggleGoal(v)}
                  className="size-4 shrink-0 accent-[var(--accent)]"
                />
                {l}
              </label>
            ))}
          </div>
          {goalError && (
            <p id="goals-error" role="alert" className="mt-1 text-sm text-hard">
              Pick at least one goal.
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend className={label}>
            Are you interested in programming contests like ICPC? <Req />{" "}
            <Link
              href="/about#icpc-and-the-east-central-na-regional"
              target="_blank"
              className="font-normal text-accent underline underline-offset-4 hover:decoration-2"
            >
              What&apos;s ICPC?<span className="sr-only"> (opens in a new tab)</span>
            </Link>
          </legend>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
            {INTEREST.map(([v, l]) => (
              <label key={v} className="flex cursor-pointer items-center gap-2 py-1">
                <input type="radio" name="contest_interest" value={v} required className="size-4 accent-[var(--accent)]" />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
      </Group>

      <Group title="Optional extras">
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <label htmlFor="codeforces_handle" className={label}>
              Codeforces handle
            </label>
            <input id="codeforces_handle" name="codeforces_handle" maxLength={24} pattern="[A-Za-z0-9_.\-]{3,24}" title={HANDLE.title} autoComplete="off" spellCheck={false} className={input} />
          </div>
          <div>
            <label htmlFor="kattis_handle" className={label}>
              Kattis username
            </label>
            <input id="kattis_handle" name="kattis_handle" maxLength={40} {...HANDLE} autoComplete="off" spellCheck={false} className={input} />
          </div>
          <div>
            <label htmlFor="leetcode_handle" className={label}>
              LeetCode username
            </label>
            <input id="leetcode_handle" name="leetcode_handle" maxLength={40} {...HANDLE} autoComplete="off" spellCheck={false} className={input} />
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="discord_username" className={label}>
              Discord username
            </label>
            <input
              id="discord_username"
              name="discord_username"
              maxLength={32}
              pattern="[A-Za-z0-9_.]{2,32}"
              title="2–32 letters, numbers, dots or underscores"
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. alex.codes"
              className={input}
            />
          </div>
          <div>
            <label htmlFor="heard_from" className={label}>
              How did you hear about us?
            </label>
            <select id="heard_from" name="heard_from" defaultValue="" className={select}>
              <option value="">Choose one</option>
              {HEARD.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="about" className={label}>
            Anything else you&apos;d like us to know?
          </label>
          <textarea
            id="about"
            name="about"
            rows={3}
            maxLength={1000}
            placeholder="e.g. any CS or competitive programming experience, topics you'd like us to cover…"
            className={`${input} resize-y`}
          />
        </div>
      </Group>

      <label className="flex items-start gap-3 text-sm text-muted">
        <input type="checkbox" name="consent" required className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
        <span className="min-w-0 break-words">
          I agree that UWindsor CPC may store these details to contact me about club activities. Only the club&apos;s
          executives can see them, they&apos;re never sold, and they&apos;re shared only if the UWSA (the student union)
          needs to verify our membership. Registrations inactive for more than a year are removed.{" "}
          <span className="text-fg">
            All your data is handled securely. If you ever want it deleted, contact any executive
            {isPlaceholder(clubEmail) ? "" : ` or email ${clubEmail}`} and they&apos;ll remove it.
          </span>
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-button px-7 py-3.5 font-semibold text-on-accent transition-colors hover:bg-button-hover disabled:cursor-wait disabled:opacity-70"
        >
          {sending ? "Signing you up…" : "Sign up"}
        </button>
        <p aria-live="polite" className="text-sm text-hard">
          {status.kind === "error" ? status.message : ""}
        </p>
      </div>
    </form>
  );
}
