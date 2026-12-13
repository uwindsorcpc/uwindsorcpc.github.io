import { PracticeLoader } from "@/components/practice/PracticeLoader";
import { PracticeTabs } from "@/components/practice/PracticeTabs";
import { pageMetadata } from "@/lib/metadata";
import { PROBLEM, SAMPLES } from "@/lib/practice/problem";

export const metadata = pageMetadata({
  title: "Try a problem",
  description: "Solve a real interview-style programming problem in C, C++, Java or Python, right in your browser, and see if it's Accepted.",
  path: "/practice",
});

/**
 * On large screens the page fills the window below the navbar, like an IDE:
 * the problem and the editor each scroll on their own. On phones it stacks.
 */
export default function PracticePage() {
  return (
    <div className="mx-auto w-full max-w-[90rem] px-4 py-8 sm:px-6 lg:py-5">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:h-[calc(100dvh-4.0625rem-2.5rem)] lg:min-h-[34rem] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-8">
        <Statement />
        <PracticeLoader />
      </div>
    </div>
  );
}

function Statement() {
  return (
    <article className="min-w-0 lg:overflow-y-auto lg:pr-4">
      <p className="font-mono text-sm text-accent">Try it yourself</p>
      <h1 className="headline mt-2 text-5xl sm:text-6xl">{PROBLEM.title}</h1>
      <p className="mt-3 font-mono text-xs text-muted">Time limit: 1 s for C and C++, 2 s for Java, 3 s for Python</p>

      <PracticeTabs problem={<ProblemText />} />
    </article>
  );
}

function ProblemText() {
  return (
    <>
      <div className="flex flex-col gap-4 leading-relaxed text-muted [&_strong]:font-semibold [&_strong]:text-fg">
        <p>
          You&apos;re given a list of <strong>n</strong> integers and a target number <strong>k</strong>. Is there a pair of
          numbers at two <strong>different positions</strong> in the list that adds up to exactly k?
        </p>
        <p>This one shows up in technical interviews all the time.</p>

        <h2 className="condensed mt-2 text-xl font-bold text-fg">Input</h2>
        <p>
          The first line has n and k (1 ≤ n ≤ 200,000 and 1 ≤ k ≤ 10<sup>9</sup>). The second line has the n integers, each
          between 1 and 10<sup>9</sup>.
        </p>

        <h2 className="condensed mt-2 text-xl font-bold text-fg">Output</h2>
        <p>
          Print <strong>YES</strong> if such a pair exists, otherwise <strong>NO</strong>.
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-5">
        {SAMPLES.map((s, i) => (
          <div key={i} className="grid gap-4 sm:grid-cols-2">
            <Sample title={`Sample ${i + 1} input`} text={s.input} />
            <Sample title={`Sample ${i + 1} output`} text={s.output} />
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        In sample 1, 2 + 7 = 9. In sample 2, 5 + 5 would be 10, but there&apos;s only one 5, and a number can&apos;t pair
        with itself.
      </p>

      <p className="mt-6 text-sm leading-relaxed text-muted">
        Submissions are checked on 8 tests. The last two have 200,000 numbers each, so checking every pair runs out of
        time.
      </p>
    </>
  );
}

function Sample({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-fg">{title}</p>
      <pre className="overflow-x-auto rounded-md border border-border bg-surface p-3 font-mono text-sm text-fg">{text}</pre>
    </div>
  );
}
