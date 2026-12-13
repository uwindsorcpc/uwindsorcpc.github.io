"use client";

import { useMemo, useState, type ReactNode } from "react";

import { LANGUAGES } from "@/lib/practice/judge";
import { PROBLEM, REFERENCE_SOLUTIONS, SAMPLES, problemTests, type Test } from "@/lib/practice/problem";
import { secondaryBtn } from "./styles";

const PREVIEW = 1500;

const kb = (s: string) => {
  const bytes = new TextEncoder().encode(s).length;
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
};

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

/** Admin → Practice → Problem & tests: everything behind the current problem. Read-only (it lives in code). */
export function PracticeProblem() {
  const tests = useMemo(() => problemTests(), []);
  const [open, setOpen] = useState<number | null>(null);
  const [ref, setRef] = useState(0);

  return (
    <div className="flex flex-col gap-10">
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">{PROBLEM.title}</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-muted">Slug</dt>
            <dd className="font-mono">{PROBLEM.slug}</dd>
            <dt className="text-muted">Limits</dt>
            <dd>
              n ≤ {PROBLEM.limits.n.toLocaleString()}, values and k between 1 and {PROBLEM.limits.value.toLocaleString()}
            </dd>
            <dt className="text-muted">Output</dt>
            <dd>YES or NO</dd>
            <dt className="text-muted">Checking</dt>
            <dd>Word by word, ignoring extra spaces, blank lines and letter case</dd>
            <dt className="text-muted">Order</dt>
            <dd>Small tests run together; the big ones only run if all small tests pass</dd>
            <dt className="text-muted">Samples</dt>
            <dd>{SAMPLES.length} (shown on the page; also tests 1 and 2)</dd>
          </dl>
        </div>

        <div className="rounded-lg border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">Judge settings</h2>
          <p className="mt-1 text-sm text-muted">Public Judge0 server (ce.judge0.com), called from the visitor&apos;s browser. Memory limit 256 MB.</p>
          <table className="mt-3 w-full text-left text-sm">
            <thead className="font-mono text-xs text-muted">
              <tr>
                <th className="py-1 pr-3">Language</th>
                <th className="py-1 pr-3">Judge0 ID</th>
                <th className="py-1 pr-3">Time limit</th>
                <th className="py-1">Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {LANGUAGES.map((l) => (
                <tr key={l.id}>
                  <td className="py-1.5 pr-3">{l.label}</td>
                  <td className="py-1.5 pr-3 font-mono">{l.judge0}</td>
                  <td className="py-1.5 pr-3 font-mono">{l.seconds} s</td>
                  <td className="py-1.5 font-mono text-xs text-muted">
                    {l.id === "cpp" ? "-O2 -std=c++17" : l.id === "c" ? "-O2" : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Tests ({tests.length})</h2>
        <p className="mt-1 text-sm text-muted">
          Generated from a fixed seed in <code className="font-mono">src/lib/practice/problem.ts</code>, so every visitor gets the
          same ones. To change a test, edit that file.
        </p>
        <div className="mt-4 overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface font-mono text-xs text-muted">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">What it checks</th>
                <th className="px-3 py-2 text-right">n</th>
                <th className="px-3 py-2 text-right">Input</th>
                <th className="px-3 py-2">Expected</th>
                <th className="px-3 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tests.map((t, i) => (
                <TestRow key={i} t={t} i={i} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Reference solutions</h2>
        <p className="mt-1 text-sm text-muted">Known to get Accepted on every test.</p>
        <div className="mt-4 overflow-hidden rounded-lg border border-border">
          <div className="flex flex-wrap items-center gap-1 border-b border-border bg-surface p-1">
            {REFERENCE_SOLUTIONS.map((r, i) => (
              <button
                key={r.label}
                type="button"
                aria-pressed={ref === i}
                onClick={() => setRef(i)}
                className="rounded-md px-3 py-1.5 font-mono text-xs text-muted aria-pressed:bg-accent-soft aria-pressed:text-fg"
              >
                {r.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(REFERENCE_SOLUTIONS[ref].code)}
              className="ml-auto px-3 font-mono text-xs text-muted hover:text-fg"
            >
              Copy
            </button>
          </div>
          <pre className="max-h-[28rem] overflow-auto p-4 font-mono text-xs leading-relaxed">{REFERENCE_SOLUTIONS[ref].code}</pre>
        </div>
      </section>
    </div>
  );
}

function TestRow({ t, i, open, onToggle }: { t: Test; i: number; open: boolean; onToggle: () => void }) {
  const n = Number(t.input.split(/\s+/, 1)[0]);
  return (
    <>
      <tr className={open ? "bg-accent-soft" : ""}>
        <td className="px-3 py-2 font-mono font-bold">{i + 1}</td>
        <td className="px-3 py-2">
          {t.note}
          {t.big && <span className="ml-2 rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted">big</span>}
        </td>
        <td className="px-3 py-2 text-right font-mono tabular-nums">{n.toLocaleString()}</td>
        <td className="px-3 py-2 text-right font-mono tabular-nums text-muted">{kb(t.input)}</td>
        <td className="px-3 py-2 font-mono">{t.output.trim()}</td>
        <td className="px-3 py-2 whitespace-nowrap text-right">
          <button type="button" onClick={onToggle} className="text-accent underline-offset-4 hover:underline">
            {open ? "Hide" : "View"}
          </button>
          <button
            type="button"
            onClick={() => download(`${PROBLEM.slug}-test${i + 1}.in.txt`, t.input)}
            className="ml-3 text-accent underline-offset-4 hover:underline"
          >
            Input
          </button>
          <button
            type="button"
            onClick={() => download(`${PROBLEM.slug}-test${i + 1}.out.txt`, t.output)}
            className="ml-3 text-accent underline-offset-4 hover:underline"
          >
            Output
          </button>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={6} className="bg-surface px-3 py-3">
            <div className="grid gap-3 md:grid-cols-[1fr_12rem]">
              <div>
                <p className="mb-1 text-xs text-muted">
                  Input{t.input.length > PREVIEW ? ` (first ${PREVIEW.toLocaleString()} characters; use Input to download all)` : ""}
                </p>
                <pre className="max-h-64 overflow-auto rounded-md border border-border bg-bg p-3 font-mono text-xs whitespace-pre-wrap break-all">
                  {t.input.length > PREVIEW ? `${t.input.slice(0, PREVIEW)}…` : t.input}
                </pre>
              </div>
              <div>
                <p className="mb-1 text-xs text-muted">Expected output</p>
                <pre className="rounded-md border border-border bg-bg p-3 font-mono text-xs">{t.output}</pre>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export function PracticeAdmin({ log }: { log: ReactNode }) {
  const [view, setView] = useState<"log" | "problem">("log");
  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Practice view" className="inline-flex w-fit rounded-lg border border-border bg-surface p-1">
        {(
          [
            ["log", "Submissions"],
            ["problem", "Problem & tests"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={view === k}
            onClick={() => setView(k)}
            className={`${secondaryBtn} border-0 bg-transparent px-3 py-1.5 font-mono text-xs aria-pressed:bg-accent-soft`}
          >
            {label}
          </button>
        ))}
      </div>
      {view === "log" ? log : <PracticeProblem />}
    </div>
  );
}
