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

export type Test = {
  input: string;
  output: string;
  /** run after the small tests pass */
  big?: boolean;
  /** what this test checks (shown in Admin → Practice) */
  note?: string;
};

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

function build(a: number[], k: number, note: string, big = false): Test {
  return { input: `${a.length} ${k}\n${a.join(" ")}\n`, output: `${answer(a, k)}\n`, big, note };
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
      if (answer(a, k) === want) return build(a, k, `Random, ${n} numbers, answer ${want}`);
    }
  };

  return [
    build([2, 7, 11, 15, 1], 9, "Sample 1"),
    build([5, 1, 3], 10, "Sample 2: 5 can't pair with itself"),
    build([5, 5], 10, "Same value at two different positions"),
    build([7], 14, "Only one number"),
    small(1000, "YES"),
    small(60, "NO"),
    build(
      Array.from({ length: N }, () => 2 * int(1, V / 2 - 1)),
      2 * int(1, V / 2 - 1) + 1,
      "Big, answer NO: all numbers even, k odd. Checking every pair times out",
      true,
    ),
    build(
      [...Array.from({ length: N - 2 }, () => 4 * int(1, V / 4 - 1)), 1, 2],
      3,
      "Big, answer YES: the only pair is the last two numbers. Checking every pair times out",
      true,
    ),
  ];
}

/** Compare outputs word by word, ignoring extra spaces, blank lines and letter case (yes = YES). */
export function sameOutput(got: string, want: string) {
  const a = got.trim().toUpperCase().split(/\s+/);
  const b = want.trim().toUpperCase().split(/\s+/);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** Known-good solutions (Accepted on the judge), shown in Admin → Practice. */
export const REFERENCE_SOLUTIONS: { label: string; code: string }[] = [
  {
    label: "C++ (hash set, O(n))",
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long k;
    cin >> n >> k;
    unordered_set<long long> seen;
    bool found = false;
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        if (seen.count(k - x)) found = true;
        seen.insert(x);
    }
    cout << (found ? "YES" : "NO") << "\\n";
}
`,
  },
  {
    label: "Python (hash set, O(n))",
    code: `import sys

data = sys.stdin.buffer.read().split()
n, k = int(data[0]), int(data[1])
seen = set()
found = False
for t in data[2:2 + n]:
    x = int(t)
    if k - x in seen:
        found = True
        break
    seen.add(x)
print("YES" if found else "NO")
`,
  },
  {
    label: "C (sort + two pointers, O(n log n))",
    code: `#include <stdio.h>
#include <stdlib.h>

long long a[200000];

int cmp(const void *x, const void *y) {
    long long p = *(const long long *)x, q = *(const long long *)y;
    return (p > q) - (p < q);
}

int main(void) {
    int n;
    long long k;
    scanf("%d %lld", &n, &k);
    for (int i = 0; i < n; i++) scanf("%lld", &a[i]);
    qsort(a, n, sizeof a[0], cmp);
    int i = 0, j = n - 1;
    while (i < j) {
        long long s = a[i] + a[j];
        if (s == k) { puts("YES"); return 0; }
        if (s < k) i++; else j--;
    }
    puts("NO");
    return 0;
}
`,
  },
];
