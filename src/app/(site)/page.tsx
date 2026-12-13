import Link from "next/link";

import { NextEvent } from "@/components/events/NextEvent";
import { JudgeDemo } from "@/components/home/JudgeDemo";
import { ButtonLink, Container, ExternalButton, SectionHeading } from "@/components/ui";
import { isPlaceholder, site } from "@/lib/content";
import { fetchEvents } from "@/lib/db/queries";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ description: site.description, path: "/" });

// The moment this page was built. The countdown uses it until the visitor's clock takes over.
const builtAt = Date.now();

// Tells Google the site's name. Without it, Google shows the parent domain's name ("GitHub") above results.
// https://developers.google.com/search/docs/appearance/site-names
const home = `${site.url}/`;
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${home}#website`,
      name: site.name,
      alternateName: [site.fullName, "CPC UWindsor"],
      url: home,
      publisher: { "@id": `${home}#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${home}#organization`,
      name: site.fullName,
      alternateName: [site.name, "CPC UWindsor"],
      url: home,
      logo: `${site.url}/brand/icon-512.png`,
      email: site.email,
      description: site.description,
      parentOrganization: { "@type": "CollegeOrUniversity", name: "University of Windsor", url: "https://www.uwindsor.ca/" },
      sameAs: [site.discordUrl, ...site.socials.map((s) => s.url)].filter((u) => !isPlaceholder(u)),
    },
  ],
};

export default async function HomePage() {
  const events = await fetchEvents();

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {/* Hero: the headline, and a solution being written and judged */}
      <section className="border-b border-border">
        <Container className="grid items-center gap-12 pt-14 pb-16 sm:pt-20 sm:pb-24 lg:grid-cols-[1fr_1fr] lg:gap-16">
          <div>
            <h1 className="headline text-[min(3.4rem,12vw)] sm:text-[4.75rem] lg:text-[4.25rem] xl:text-[5.25rem]">
              {site.home.headline.match(/[^.!?]+[.!?]?/g)?.map((line) => (
                <span key={line} className="block whitespace-nowrap">
                  {line.trim()}
                </span>
              ))}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-pretty text-muted sm:mt-8">{site.home.pitch}</p>
            <div className="mt-8 flex flex-wrap gap-3 sm:mt-10">
              <ButtonLink href="/join" size="lg">
                Join the club
              </ButtonLink>
              <ButtonLink href="/events" variant="secondary" size="lg">
                See events
              </ButtonLink>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <JudgeDemo />
            {/* The demo's call to action: a card the eye lands on right after the judge animation. */}
            <Link
              href="/practice"
              className="group flex items-center justify-between gap-4 rounded-xl border-2 border-accent bg-accent-soft px-4 py-3.5 transition hover:-translate-y-0.5 hover:shadow-lg sm:px-5 sm:py-4"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span aria-hidden="true" className="relative flex size-2.5 shrink-0">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-easy opacity-60 motion-reduce:hidden" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-easy" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-fg">Your turn: try a problem yourself</span>
                  <span className="block text-sm text-muted">Write it in C++, Python, Java or C. Judged in seconds.</span>
                </span>
              </span>
              <span className="shrink-0 rounded-md bg-button px-4 py-2 text-sm font-semibold text-on-accent transition-colors group-hover:bg-button-hover">
                Try it <span aria-hidden="true">→</span>
              </span>
            </Link>
          </div>
        </Container>
      </section>

      {/* What we do: the things the club runs */}
      <section aria-labelledby="what-we-do" className="py-20 sm:py-28">
        <Container>
          <SectionHeading id="what-we-do">What we do</SectionHeading>
          <ul className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {site.home.highlights.map((h) => (
              <li key={h.title} className="border-t border-border pt-6">
                <h3 className="condensed text-2xl font-bold text-balance">{h.title}</h3>
                <p className="mt-3 leading-relaxed text-pretty text-muted">{h.text}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Next event */}
      <section aria-labelledby="next-event" className="border-t border-border py-20 sm:py-28">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
          <div>
            <SectionHeading id="next-event" sub="Weekly practice, workshops and club contests, all on campus.">
              Next event
            </SectionHeading>
            <ButtonLink href="/events" variant="secondary">
              All events
            </ButtonLink>
          </div>
          <NextEvent events={events} builtAt={builtAt} />
        </Container>
      </section>

      {/* Why join: three payoffs side by side, ICPC marked with the accent */}
      <section aria-labelledby="why-join" className="bg-surface py-20 sm:py-28">
        <Container>
          <h2 id="why-join" className="headline scroll-mt-24 max-w-4xl text-5xl text-balance sm:text-7xl">
            One skill. Three ways it pays off.
          </h2>
          <ul className="mt-14 grid gap-x-10 gap-y-12 lg:grid-cols-3">
            {site.home.paths.map((p) => (
              <li
                key={p.title}
                className={`flex flex-col border-t pt-6 ${p.featured ? "border-t-2 border-accent" : "border-border"}`}
              >
                <h3 className="condensed text-3xl font-bold text-balance">{p.title}</h3>
                <p className="mt-3 flex-1 leading-relaxed text-pretty text-muted">{p.text}</p>
                <Link
                  href={p.link.href}
                  className="mt-5 inline-flex w-fit text-sm font-semibold text-accent underline-offset-4 hover:underline"
                >
                  {p.link.label} →
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-14 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/join" size="lg">
              Join the club
            </ButtonLink>
            <ExternalButton href={site.discordUrl} variant="secondary" size="lg">
              Join the Discord
            </ExternalButton>
          </div>
        </Container>
      </section>
    </>
  );
}
