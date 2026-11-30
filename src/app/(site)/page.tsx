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
          <JudgeDemo />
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

      {/* ICPC: full-width band */}
      <section aria-labelledby="road-to-icpc" className="bg-surface py-20 sm:py-28">
        <Container className="grid gap-10 lg:grid-cols-[1.6fr_1fr] lg:items-end">
          <div>
            <h2 id="road-to-icpc" className="headline scroll-mt-24 text-5xl text-balance sm:text-7xl">
              The ICPC East Central regional happens here, at UWindsor.
            </h2>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-pretty text-muted">
              Teams of three, one computer, five hours, a dozen problems. We train UWindsor students from their first
              problem all the way to the regional, and we want to send more teams every year.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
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
