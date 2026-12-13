/**
 * The current "Try it yourself" problem: Pair Sum (a classic interview question).
 *
 * Easy with a hash set (or sorting), but checking every pair is O(n²) ≈ 2·10^10
 * steps on the big tests and times out. Tests are generated from a fixed seed,
 * so every visitor gets the same ones and nothing large ships with the page.
 *
 * To swap in another problem later: change PROBLEM, SAMPLES, problemTests(),
 * the statement on /practice and the starter code. Old submissions stay in the
 * log under their own `problem` slug.
 */

export type Test = { input: string; output: string; /** run after the small tests pass */ big?: boolean };

export const PROBLEM = {
  slug: "pair-sum",
  title: "Pair Sum",
  limits: { n: 200_000, value: 1_000_000_000 },
} as const;

/** Saved in the browser after an Accepted: the UWin ID that solved it (unlocks others' code). */
export const SOLVED_KEY = `cpc-practice-solved-${PROBLEM.slug}`;

/** Small, fast pseudo-random generator (mulberry32). Same seed, same tests. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function answer(a: number[], k: number) {
  const seen = new Set<number>();
  for (const x of a) {
    if (seen.has(k - x)) return "YES";
    seen.add(x);
  }
  return "NO";
}

function build(a: number[], k: number, big = false): Test {
  return { input: `${a.length} ${k}\n${a.join(" ")}\n`, output: `${answer(a, k)}\n`, big };
}

export const SAMPLES: { input: string; output: string }[] = [
  { input: "5 9\n2 7 11 15 1", output: "YES" },
  { input: "3 10\n5 1 3", output: "NO" },
];

export function problemTests(): Test[] {
  const r = rng(20261213);
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const N = PROBLEM.limits.n;
  const V = PROBLEM.limits.value;

  // A random list, forced to have (or not have) a pair.
  const small = (n: number, want: "YES" | "NO") => {
    for (;;) {
      const a = Array.from({ length: n }, () => int(1, 2000));
      const k = int(2, 4000);
      if (answer(a, k) === want) return build(a, k);
    }
  };

  return [
    build([2, 7, 11, 15, 1], 9), // sample 1: YES
    build([5, 1, 3], 10), // sample 2: NO, 5 can't be used twice
    build([5, 5], 10), // YES: two different positions with the same value
    build([7], 14), // NO: just one number
    small(1000, "YES"),
    small(60, "NO"),
    // Big NO: every number is even and k is odd, so no pair works.
    build(Array.from({ length: N }, () => 2 * int(1, V / 2 - 1)), 2 * int(1, V / 2 - 1) + 1, true),
    // Big YES: the only pair is the last two numbers, so checking every pair takes the longest.
    build([...Array.from({ length: N - 2 }, () => 4 * int(1, V / 4 - 1)), 1, 2], 3, true),
  ];
}

/** Compare outputs word by word, ignoring extra spaces, blank lines and letter case (yes = YES). */
export function sameOutput(got: string, want: string) {
  const a = got.trim().toUpperCase().split(/\s+/);
  const b = want.trim().toUpperCase().split(/\s+/);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
