import { PracticeLoader } from "@/components/practice/PracticeLoader";
import { Container } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { RANGE_SUMS } from "@/lib/practice/rangeSums";

export const metadata = pageMetadata({
  title: "Try a problem",
  description: "Solve a real competitive programming problem in C, C++, Java or Python, right in your browser, and see if it's Accepted.",
  path: "/practice",
});

export default function PracticePage() {
  return (
    <Container className="py-10 sm:py-14">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <Statement />
        <PracticeLoader />
      </div>
    </Container>
  );
}

function Statement() {
  return (
    <article className="min-w-0">
      <p className="font-mono text-sm text-accent">Try it yourself · Problem A</p>
      <h1 className="headline mt-2 text-5xl sm:text-6xl">{RANGE_SUMS.title}</h1>
      <p className="mt-3 font-mono text-xs text-muted">Time limit: 1 s for C and C++, 2 s for Java, 3 s for Python</p>

      <div className="mt-8 flex flex-col gap-4 leading-relaxed text-muted [&_strong]:font-semibold [&_strong]:text-fg">
        <p>
          You&apos;re given <strong>n</strong> integers a<sub>1</sub>, a<sub>2</sub>, …, a<sub>n</sub> and <strong>q</strong>{" "}
          questions. Each question gives two positions <strong>l</strong> and <strong>r</strong>. Answer it with the sum a
          <sub>l</sub> + a<sub>l+1</sub> + … + a<sub>r</sub>.
        </p>

        <h2 className="condensed mt-2 text-xl font-bold text-fg">Input</h2>
        <p>
          The first line has n and q (1 ≤ n, q ≤ 10<sup>5</sup>). The second line has the n integers, each between −10
          <sup>6</sup> and 10<sup>6</sup>. Each of the next q lines has l and r (1 ≤ l ≤ r ≤ n).
        </p>

        <h2 className="condensed mt-2 text-xl font-bold text-fg">Output</h2>
        <p>For each question, print the sum on its own line.</p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Sample title="Sample input" text={"5 3\n3 -1 4 1 5\n1 3\n2 5\n4 4"} />
        <Sample title="Sample output" text={"6\n9\n1"} />
      </div>

      <p className="mt-6 text-sm leading-relaxed text-muted">
        Submissions are checked on 5 tests. The last one is big: 100,000 numbers and 100,000 questions, so a slow
        solution runs out of time.
      </p>
    </article>
  );
}

function Sample({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-fg">{title}</p>
      <pre className="rounded-md border border-border bg-surface p-3 font-mono text-sm text-fg">{text}</pre>
    </div>
  );
}
