/**
 * "Range Sums", the first Try-it-yourself problem (the one in the homepage demo).
 *
 * Easy idea (prefix sums), two classic traps:
 *  - summing each range in a loop is O(n·q) and times out on the last test;
 *  - sums reach 10^11, so 32-bit int overflows on test 4.
 *
 * Tests are generated from a fixed seed, so every visitor gets the same ones and
 * nothing large has to be shipped with the page.
 */

export type Test = { input: string; output: string };

export const RANGE_SUMS = {
  slug: "range-sums",
  title: "Range Sums",
  limits: { n: 100_000, q: 100_000, a: 1_000_000 },
} as const;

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

function build(a: number[], queries: [number, number][]): Test {
  const prefix = [0];
  for (const x of a) prefix.push(prefix[prefix.length - 1] + x); // ≤ 10^11, exact in a JS number
  return {
    input: `${a.length} ${queries.length}\n${a.join(" ")}\n${queries.map(([l, r]) => `${l} ${r}`).join("\n")}\n`,
    output: queries.map(([l, r]) => String(prefix[r] - prefix[l - 1])).join("\n") + "\n",
  };
}

export const SAMPLE: Test = build(
  [3, -1, 4, 1, 5],
  [
    [1, 3],
    [2, 5],
    [4, 4],
  ],
);

export function rangeSumsTests(): Test[] {
  const r = rng(20261212);
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const A = RANGE_SUMS.limits.a;

  const random = (n: number, q: number, longRanges = false) => {
    const a = Array.from({ length: n }, () => int(-A, A));
    const qs: [number, number][] = Array.from({ length: q }, () => {
      if (longRanges) return [int(1, 50), int(n - 50, n)];
      const l = int(1, n);
      return [l, int(l, n)];
    });
    return build(a, qs);
  };

  return [
    SAMPLE,
    build([-7], [[1, 1]]), // one element, negative
    random(100, 100),
    // Every value is 10^6: the full range is 3·10^9, more than a 32-bit int holds.
    build(
      Array.from({ length: 3000 }, () => A),
      Array.from({ length: 3000 }, (_, i): [number, number] => (i % 2 ? [1, 3000] : [int(1, 1500), int(1501, 3000)])),
    ),
    // Big and long ranges: looping over each range is ~10^10 steps and times out.
    random(RANGE_SUMS.limits.n, RANGE_SUMS.limits.q, true),
  ];
}

/** Compare outputs token by token, so trailing spaces and newlines don't matter. */
export function sameOutput(got: string, want: string) {
  const a = got.trim().split(/\s+/);
  const b = want.trim().split(/\s+/);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
