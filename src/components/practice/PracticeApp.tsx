"use client";

import Link from "next/link";
import { useId, useMemo, useState, type FormEvent } from "react";

import { JudgeBusy, LANGUAGES, judge, type Lang, type Result } from "@/lib/practice/judge";
import { PROBLEM, SOLVED_KEY, problemTests } from "@/lib/practice/problem";
import { STARTERS } from "@/lib/practice/starters";
import CodeEditor from "./CodeEditor";
import { publicDb } from "@/lib/supabase/clients";


const MAX_CODE = 10_000;
const DRAFT_KEY = (l: Lang) => `cpc-practice-${PROBLEM.slug}-${l}`;
const ID_KEY = "cpc-practice-uwin-id";

const VERDICTS: Record<Result["verdict"], { label: string; tone: string }> = {
  accepted: { label: "Accepted", tone: "text-easy" },
  wrong_answer: { label: "Wrong Answer", tone: "text-hard" },
  time_limit: { label: "Time Limit Exceeded", tone: "text-medium" },
  runtime_error: { label: "Run Time Error", tone: "text-violet" },
  compile_error: { label: "Compilation Error", tone: "text-hard" },
};

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const CHEER = [
  (n: string) => `Nice work, ${n}! All tests passed.`,
  (n: string) => `${n}, that's an Accepted. Love to see it.`,
  (n: string) => `Look at you go, ${n}! Clean solve.`,
  (n: string) => `Solid, ${n}. That's exactly the idea.`,
  (n: string) => `${n} with the Accepted! See you at the next practice.`,
];
const NUDGE = [
  (n: string) => `Close one, ${n}. Tweak it and go again.`,
  (n: string) => `Not quite yet, ${n}, but every failed test teaches something.`,
  (n: string) => `${n}, keep at it. Plenty of people get stuck here at first.`,
  (n: string) => `Almost there, ${n}. Read the hint below and try again.`,
  (n: string) => `Don't give up, ${n}. This one clicks once you see the trick.`,
];

/** A nudge in the right direction, without giving the answer away. */
function hint(r: Result): string | null {
  if (r.verdict === "time_limit")
    return "Hint: checking every pair is too slow for 200,000 numbers. For each number, can you tell instantly whether the number it needs has already appeared?";
  if (r.verdict === "wrong_answer")
    return "Hint: check the samples, and the cases where the same value appears twice or there's only one number.";
  if (r.verdict === "compile_error") return "Your code didn't compile. Check the message below.";
  if (r.verdict === "runtime_error") return "Your program crashed. Check your array sizes and indexes.";
  return null;
}

type Greeting = { member: boolean; first_name: string | null } | null;
type State =
  | { kind: "idle" }
  | { kind: "running"; step: number }
  | { kind: "done"; result: Result; greeting: Greeting; message: string | null; logError?: string }
  | { kind: "error"; message: string };

function readLocal(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeLocal(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage blocked: drafts just aren't kept */
  }
}

/** The editor, UWin ID box and results. Browser-only (see PracticeLoader). */
export default function PracticeApp() {
  const ids = useId();
  const tests = useMemo(() => problemTests(), []);
  const [lang, setLang] = useState<Lang>(() => (readLocal(`${ID_KEY}-lang`) as Lang | null) ?? "cpp");
  const [code, setCode] = useState(() => readLocal(DRAFT_KEY(lang)) ?? STARTERS[lang]);
  const [uwinId, setUwinId] = useState(() => readLocal(ID_KEY) ?? "");
  const [state, setState] = useState<State>({ kind: "idle" });
  const running = state.kind === "running";

  function changeLang(next: Lang) {
    writeLocal(DRAFT_KEY(lang), code);
    writeLocal(`${ID_KEY}-lang`, next);
    setLang(next);
    setCode(readLocal(DRAFT_KEY(next)) ?? STARTERS[next]);
  }

  function editCode(v: string) {
    setCode(v);
    writeLocal(DRAFT_KEY(lang), v);
  }

  function reset() {
    if (!window.confirm("Replace your code with the starter code?")) return;
    editCode(STARTERS[lang]);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const id = uwinId.trim().toLowerCase().replace(/@uwindsor\.ca$/, "");
    if (!code.trim()) return setState({ kind: "error", message: "Write some code first." });
    if (code.length > MAX_CODE) return setState({ kind: "error", message: "Your code is too long (10,000 characters at most)." });
    writeLocal(ID_KEY, id);

    setState({ kind: "running", step: 1 });
    let result: Result;
    try {
      result = await judge(lang, code, tests, (step) => setState({ kind: "running", step }));
    } catch (err) {
      setState({
        kind: "error",
        message:
          err instanceof JudgeBusy
            ? "The judge is busy right now. Please try again in a minute."
            : "Couldn't reach the judge. Check your connection and try again.",
      });
      return;
    }

    if (result.verdict === "accepted") writeLocal(SOLVED_KEY, id);
    const { data, error } = await publicDb.rpc("submit_practice", {
      p_problem: PROBLEM.slug,
      p_uwin_id: id,
      p_language: lang,
      p_code: code,
      p_verdict: result.verdict,
      p_tests_passed: result.passed,
      p_tests_total: result.total,
      p_time_ms: result.timeMs,
      p_memory_kb: result.memoryKb,
    });
    setState({
      kind: "done",
      result,
      greeting: error ? null : (data as Greeting),
      // Picked once here, so typing in the editor afterwards doesn't change it.
      message:
        !error && (data as Greeting)?.member && (data as Greeting)?.first_name
          ? pick(result.verdict === "accepted" ? CHEER : NUDGE)((data as Greeting)!.first_name!)
          : null,
      logError: error ? (error.code === "22023" || error.code === "53400" ? error.message : "Your result couldn't be saved.") : undefined,
    });
  }

  return (
    <form onSubmit={submit} className="flex min-w-0 flex-col gap-4 lg:h-full lg:overflow-y-auto">
      <div className="flex shrink-0 flex-col overflow-hidden rounded-lg border border-border bg-surface lg:min-h-[20rem] lg:flex-1">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-3 py-2">
          <label htmlFor={`${ids}-lang`} className="sr-only">
            Language
          </label>
          <select
            id={`${ids}-lang`}
            value={lang}
            onChange={(e) => changeLang(e.target.value as Lang)}
            disabled={running}
            className="h-9 rounded-md border border-border bg-bg px-2 font-mono text-sm text-fg focus:border-accent focus:outline-none"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <button type="button" onClick={reset} disabled={running} className="font-mono text-xs text-muted hover:text-fg">
            Reset code
          </button>
        </div>
        <div className="h-[26rem] lg:h-auto lg:min-h-0 lg:flex-1">
          <CodeEditor language={LANGUAGES.find((l) => l.id === lang)!.monaco} value={code} onChange={editCode} />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor={`${ids}-id`} className="block text-sm font-medium">
            Your UWin ID <span className="text-hard">*</span>
          </label>
          <div className="mt-1.5 flex items-stretch overflow-hidden rounded-lg border border-border bg-bg focus-within:border-accent">
            <input
              id={`${ids}-id`}
              required
              value={uwinId}
              onChange={(e) => setUwinId(e.target.value)}
              maxLength={60}
              pattern="\s*[A-Za-z0-9._\-]{1,40}(@[Uu][Ww][Ii][Nn][Dd][Ss][Oo][Rr]\.[Cc][Aa])?\s*"
              title="The part of your UWindsor email before @uwindsor.ca"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="smith1a"
              aria-describedby={`${ids}-id-help`}
              className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-fg placeholder:text-muted/70 focus:outline-none"
            />
            <span className="flex items-center border-l border-border px-3 text-sm text-muted">@uwindsor.ca</span>
          </div>
          <p id={`${ids}-id-help`} className="mt-1 text-xs text-muted">
            The first part of your UWindsor email. If you solve it, you appear on the leaderboard as your first name and last
            initial (or Guest) with a partly hidden ID, and others who solve it can read your code.
          </p>
        </div>
        <button
          type="submit"
          disabled={running}
          className="inline-flex h-[2.875rem] items-center justify-center rounded-md bg-button px-7 font-semibold text-on-accent transition-colors hover:bg-button-hover disabled:cursor-wait disabled:opacity-70 sm:mb-[1.375rem]"
        >
          {running ? "Judging…" : "Submit"}
        </button>
      </div>

      <Outcome state={state} />
    </form>
  );
}

function Outcome({ state }: { state: State }) {
  if (state.kind === "idle") return null;
  if (state.kind === "running")
    return (
      <p role="status" className="rounded-lg border border-border bg-surface p-4 font-mono text-sm text-muted">
        {state.step === 1 ? "Running the small tests…" : "Running the big tests (200,000 numbers)…"}
      </p>
    );
  if (state.kind === "error")
    return (
      <p role="alert" className="rounded-lg border border-hard/40 bg-hard/10 p-4 text-sm text-hard">
        {state.message}
      </p>
    );

  const { result: r } = state;
  const v = VERDICTS[r.verdict];
  const ok = r.verdict === "accepted";
  const h = hint(r);
  const failedTest = r.passed + 1;

  return (
    <div role="status" className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <p className={`font-mono text-lg font-bold ${v.tone}`}>
          {v.label}
          {!ok && r.verdict !== "compile_error" && <span className="font-normal text-muted"> on test {failedTest}</span>}
        </p>
        <dl className="flex gap-5 font-mono text-sm text-muted">
          <div className="flex gap-1.5">
            <dt>Tests</dt>
            <dd className="text-fg">
              {r.passed}/{r.total}
            </dd>
          </div>
          {r.timeMs != null && (
            <div className="flex gap-1.5">
              <dt>Time</dt>
              <dd className="text-fg">{r.timeMs} ms</dd>
            </div>
          )}
          {r.memoryKb != null && (
            <div className="flex gap-1.5">
              <dt>Memory</dt>
              <dd className="text-fg">{(r.memoryKb / 1024).toFixed(1)} MB</dd>
            </div>
          )}
        </dl>
      </div>

      {r.detail && (
        <pre className="max-h-48 overflow-auto rounded-md bg-bg p-3 font-mono text-xs whitespace-pre-wrap text-muted">{r.detail}</pre>
      )}

      {state.message ? (
        <p className="text-fg">
          {state.message}
          {h && <span className="mt-1 block text-sm text-muted">{h}</span>}
        </p>
      ) : ok ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-fg">
            That&apos;s a great start! Get even better with weekly practice, workshops and contests at UWindsor CPC.
          </p>
          <Link href="/join" className="inline-flex shrink-0 items-center justify-center rounded-md bg-button px-5 py-2.5 font-semibold text-on-accent hover:bg-button-hover">
            Join the club
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-fg">
            Not quite yet. Problems like this come up in the technical rounds of almost every software job application, so the
            ideas behind them are worth learning.
            {h && <span className="mt-1 block text-sm text-muted">{h}</span>}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/resources" className="inline-flex items-center justify-center rounded-md border border-border px-5 py-2.5 font-semibold hover:bg-fg/5">
              Learn the concepts
            </Link>
            <Link href="/join" className="inline-flex items-center justify-center rounded-md bg-button px-5 py-2.5 font-semibold text-on-accent hover:bg-button-hover">
              Join the club
            </Link>
          </div>
        </div>
      )}

      {state.logError && <p className="text-xs text-muted">{state.logError}</p>}
    </div>
  );
}
