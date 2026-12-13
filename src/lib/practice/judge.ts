/**
 * Runs a submission on the public Judge0 server (ce.judge0.com) straight from
 * the visitor's browser: no API key, no server of ours. Tests run one at a time
 * and stop at the first failure, to keep the load on the free server small.
 */
import { sameOutput, type Test } from "./problem";

export type Lang = "c" | "cpp" | "java" | "python";
export type Verdict = "accepted" | "wrong_answer" | "time_limit" | "runtime_error" | "compile_error";

export type Result = {
  verdict: Verdict;
  passed: number;
  total: number;
  /** Slowest test, in ms. */
  timeMs: number | null;
  /** Most memory used by any test, in KB. */
  memoryKb: number | null;
  /** Compiler or runtime error text to show the visitor. */
  detail?: string;
};

export const LANGUAGES: { id: Lang; label: string; judge0: number; seconds: number; monaco: string }[] = [
  { id: "cpp", label: "C++ 17 (GCC 14)", judge0: 105, seconds: 1, monaco: "cpp" },
  { id: "c", label: "C (GCC 14)", judge0: 103, seconds: 1, monaco: "c" },
  { id: "java", label: "Java 17", judge0: 91, seconds: 2, monaco: "java" },
  { id: "python", label: "Python 3.12", judge0: 100, seconds: 3, monaco: "python" },
];

const JUDGE = "https://ce.judge0.com";

const enc = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const dec = (s: string | null | undefined) =>
  s ? new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))) : "";

export class JudgeBusy extends Error {}

type Judge0Response = {
  status: { id: number; description: string };
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  message: string | null;
  time: string | null;
  memory: number | null;
};

/** The free server sometimes drops a request when busy: try up to 3 times. */
async function runOne(lang: (typeof LANGUAGES)[number], code: string, stdin: string): Promise<Judge0Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await runOnce(lang, code, stdin);
    } catch (e) {
      if (attempt >= 3) throw e instanceof JudgeBusy ? e : new JudgeBusy(String(e));
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

async function runOnce(lang: (typeof LANGUAGES)[number], code: string, stdin: string): Promise<Judge0Response> {
  const res = await fetch(`${JUDGE}/submissions?base64_encoded=true&wait=true`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      language_id: lang.judge0,
      source_code: enc(code),
      stdin: enc(stdin),
      compiler_options: lang.id === "cpp" ? "-O2 -std=c++17" : lang.id === "c" ? "-O2" : undefined,
      cpu_time_limit: lang.seconds,
      wall_time_limit: lang.seconds * 3 + 2,
      memory_limit: 256000,
    }),
  });
  if (!res.ok) throw new JudgeBusy(`Judge answered ${res.status}`);
  const body = (await res.json()) as Judge0Response;
  // 1/2 = still queued (the server gave up waiting), 13/14 = the judge itself failed.
  if ([1, 2, 13, 14].includes(body.status?.id)) throw new JudgeBusy(body.status.description);
  return body;
}

export async function judge(
  langId: Lang,
  code: string,
  tests: Test[],
  /** 1 while the small tests run, 2 while the big ones run. */
  onProgress: (stage: number) => void,
): Promise<Result> {
  const lang = LANGUAGES.find((l) => l.id === langId)!;
  let timeMs: number | null = null;
  let memoryKb: number | null = null;
  const done = (verdict: Verdict, passed: number, detail?: string): Result => ({
    verdict,
    passed,
    total: tests.length,
    timeMs,
    memoryKb,
    detail: detail?.slice(0, 4000),
  });

  // The small tests run together (quick), then the big ones only if they all pass.
  const idx = tests.map((_, i) => i);
  const batches = [idx.filter((i) => !tests[i].big), idx.filter((i) => tests[i].big)].filter((b) => b.length > 0);
  for (const [b, batch] of batches.entries()) {
    onProgress(b + 1);
    const results = await Promise.all(batch.map((i) => runOne(lang, code, tests[i].input)));
    for (const [k, r] of results.entries()) {
      const i = batch[k];
      if (r.time != null) timeMs = Math.max(timeMs ?? 0, Math.round(Number(r.time) * 1000));
      if (r.memory != null) memoryKb = Math.max(memoryKb ?? 0, r.memory);

      const id = r.status.id;
      if (id === 6) return done("compile_error", 0, dec(r.compile_output));
      if (id === 5) return done("time_limit", i);
      if (id >= 7 && id <= 12) return done("runtime_error", i, dec(r.stderr) || r.status.description);
      if (id !== 3 || !sameOutput(dec(r.stdout), tests[i].output)) return done("wrong_answer", i);
    }
  }
  return done("accepted", tests.length);
}
