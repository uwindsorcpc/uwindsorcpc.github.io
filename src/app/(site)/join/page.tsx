import Link from "next/link";

import { DiscordIcon } from "@/components/icons";
import { FaqList } from "@/components/join/FaqList";
import { SignupForm } from "@/components/join/SignupForm";
import { Container, ExternalButton, PageHeader, SectionHeading } from "@/components/ui";
import { isPlaceholder, site } from "@/lib/content";
import { fetchFaqs } from "@/lib/db/queries";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Join",
  description: "Join UWindsor CPC: sign up in a few minutes, hop on the Discord, and come to a practice. For students who can already program and want to get better at problem solving.",
  path: "/join",
});

/** The three steps of joining, shown beside the form. Step 2 carries the Discord button. */
const steps = [
  { title: "Sign up", text: "Fill in the form on this page so we can add you to the member list and send you event updates." },
  { title: "Join the Discord", text: "Announcements, problem discussion, and a place to ask for help between sessions." },
  { title: "Come to a practice", text: "Bring a laptop and show up. We'll help you set up and solve your first problem." },
];

export default async function JoinPage() {
  const faqs = await fetchFaqs();

  return (
    <>
      <PageHeader
        title="Join the club"
        intro="Membership is open to every UWindsor student, from any program or year. It takes a few minutes."
      />

      <Container className="py-14">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-12 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-12">
          <section aria-labelledby="signup" className="rounded-lg bg-surface p-6 sm:p-10">
            <h2 id="signup" className="condensed text-3xl font-bold">
              Become a member
            </h2>
            <aside aria-labelledby="before-you-join" className="mt-4 mb-8 border-l-2 border-accent pl-4">
              <h3 id="before-you-join" className="font-semibold">
                Before you join
              </h3>
              <p className="mt-1 leading-relaxed text-muted">
                We teach competitive programming, not programming basics.{" "}
                <Link href="/about#who-its-for" className="font-medium text-accent underline underline-offset-4 hover:decoration-2">
                  See what you should know before joining
                </Link>
                . It&apos;s a recommendation, not a requirement.
              </p>
            </aside>
            <SignupForm clubEmail={site.email} />
          </section>

          {/* Beside the form (and following it while you scroll): the three steps, with the Discord button in step 2 */}
          <aside aria-labelledby="how" className="lg:sticky lg:top-24">
            <h2 id="how" className="condensed text-3xl font-bold">
              How joining works
            </h2>
            <ol className="mt-6">
              {steps.map((s, i) => (
                <li key={s.title} className="relative grid grid-cols-[2.5rem_1fr] gap-x-4 pb-9 last:pb-0">
                  {/* line linking the steps */}
                  {i < steps.length - 1 && <span aria-hidden="true" className="absolute top-12 bottom-2 left-5 w-px bg-border" />}
                  <span
                    aria-hidden="true"
                    className={`headline flex size-10 items-center justify-center rounded-full border text-2xl ${
                      i === 0 ? "border-accent bg-accent-soft text-accent" : "border-border text-muted"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="pt-1.5">
                    <h3 className="text-lg font-semibold">
                      <span className="sr-only">Step {i + 1}: </span>
                      {s.title}
                    </h3>
                    <p className="mt-1 leading-relaxed text-muted">{s.text}</p>
                    {i === 1 && (
                      <ExternalButton href={site.discordUrl} size="md" className="mt-4">
                        <DiscordIcon /> Join the Discord
                      </ExternalButton>
                    )}
                    {i === 2 && (
                      <Link href="/events" className="mt-3 inline-flex text-sm font-medium text-accent underline underline-offset-4 hover:decoration-2">
                        See upcoming events
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-10 border-t border-border pt-5 text-sm break-words text-muted">
              Questions before you sign up? Email{" "}
              {isPlaceholder(site.email) ? (
                <span className="text-fg">{site.email}</span>
              ) : (
                <a href={`mailto:${site.email}`} className="text-accent underline underline-offset-4">
                  {site.email}
                </a>
              )}{" "}
              or ask on Discord.
            </p>
          </aside>
        </div>

        <section aria-labelledby="faq" className="mt-20">
          <SectionHeading id="faq">FAQ</SectionHeading>
          <FaqList faqs={faqs} />
          <p className="mt-8 text-sm text-muted">
            Still have a question? Email us at{" "}
            {isPlaceholder(site.email) ? (
              <span className="text-fg">{site.email}</span>
            ) : (
              <a href={`mailto:${site.email}`} className="text-accent underline underline-offset-4">
                {site.email}
              </a>
            )}{" "}
            or ask on Discord.
          </p>
        </section>
      </Container>
    </>
  );
}
