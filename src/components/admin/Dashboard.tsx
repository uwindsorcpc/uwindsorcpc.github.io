"use client";

import { useCallback, useEffect, useState } from "react";

import { CLUB_TIMEZONE } from "@/lib/time";
import { Logo } from "../Logo";
import { ThemeToggle } from "../ThemeToggle";
import type { AdminContext } from "./AdminApp";
import { ExtendSession } from "./ExtendSession";
import { Overview } from "./Overview";
import { PracticeLog } from "./PracticeLog";
import { PracticeAdmin } from "./PracticeProblem";
import { ResourceManager } from "./ResourceManager";
import { RESOURCES } from "./resources";

type Section = { key: string; title: string; description: string };

const OVERVIEW: Section = { key: "overview", title: "Overview", description: "What's coming up and what changed recently." };
const PRACTICE: Section = {
  key: "practice",
  title: "Practice",
  description: "Submissions to “Try it yourself” on /practice, and the problem's hidden tests.",
};
const GROUPS: { label: string; sections: Section[] }[] = [
  { label: "", sections: [OVERVIEW] },
  { label: "Club", sections: RESOURCES.filter((r) => r.group === "club") },
  { label: "Website", sections: RESOURCES.filter((r) => r.group === "site") },
  { label: "Try it yourself", sections: [PRACTICE] },
];
const ALL = GROUPS.flatMap((g) => g.sections);

/** The section in the URL (#members), so a refresh or the back button keeps your place. */
function fromHash() {
  if (typeof window === "undefined") return OVERVIEW.key;
  const k = window.location.hash.slice(1);
  return ALL.some((s) => s.key === k) ? k : OVERVIEW.key;
}

function sessionNote(policy: AdminContext["policy"]) {
  if (!policy) return "";
  if (!policy.remember) return "Signs out after 30 minutes idle.";
  const until = new Date(policy.until).toLocaleString("en-CA", { timeZone: CLUB_TIMEZONE, dateStyle: "medium", timeStyle: "short" });
  return `Signed in on this device until ${until}`;
}

export function Dashboard({ ctx }: { ctx: AdminContext }) {
  const { email, signOut, signOutEverywhere } = ctx;
  const [active, setActive] = useState(fromHash);
  const [extending, setExtending] = useState(false);
  const [extended, setExtended] = useState<AdminContext["policy"]>(null);
  const policy = extended ?? ctx.policy;

  useEffect(() => {
    const onHash = () => setActive(fromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = useCallback((key: string) => {
    if (window.location.hash.slice(1) !== key) window.location.hash = key;
    setActive(key);
    window.scrollTo({ top: 0 });
  }, []);

  const section = ALL.find((s) => s.key === active) ?? OVERVIEW;
  const resource = RESOURCES.find((r) => r.key === active);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      {/* sidebar (a scrollable top bar on small screens) */}
      <aside className="border-b border-border bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:px-5 lg:py-5">
          <a href="#overview" onClick={() => go("overview")} className="flex items-center gap-2" aria-label="Admin overview">
            <Logo className="h-5" />
            <span className="rounded border border-accent/50 bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] text-accent">admin</span>
          </a>
          <div className="lg:hidden">
            <ThemeToggle />
          </div>
        </div>

        <nav aria-label="Admin sections" className="overflow-x-auto px-2 pb-2 lg:flex-1 lg:overflow-y-auto lg:px-3">
          <ul className="flex gap-1 lg:flex-col lg:gap-5">
            {GROUPS.map((g) => (
              <li key={g.label || "top"} className="contents lg:block">
                {g.label && <p className="hidden px-2 pb-1 text-[11px] font-medium tracking-wide text-muted uppercase lg:block">{g.label}</p>}
                <ul className="contents lg:flex lg:flex-col lg:gap-0.5">
                  {g.sections.map((s) => (
                    <li key={s.key} className="shrink-0">
                      <a
                        href={`#${s.key}`}
                        onClick={(e) => {
                          e.preventDefault();
                          go(s.key);
                        }}
                        aria-current={s.key === active ? "page" : undefined}
                        className="block rounded-md px-3 py-1.5 text-sm whitespace-nowrap text-muted transition-colors hover:bg-bg hover:text-fg aria-[current=page]:bg-accent-soft aria-[current=page]:font-medium aria-[current=page]:text-fg"
                      >
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </nav>

        {/* account (desktop) */}
        <div className="hidden border-t border-border px-5 py-4 text-xs text-muted lg:block">
          <p className="truncate font-mono" title={email}>
            {email}
          </p>
          <p className="mt-1">{sessionNote(policy)}</p>
          <AccountLinks
            remember={!!policy?.remember}
            onExtend={() => setExtending(true)}
            onSignOut={signOut}
            onSignOutEverywhere={signOutEverywhere}
          />
          <div className="mt-3 flex items-center justify-between">
            <a href="/" target="_blank" rel="noopener" className="underline-offset-4 hover:text-fg hover:underline">
              View site ↗
            </a>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">
          <header className="mb-6">
            <h1 className="text-2xl font-bold">{section.title}</h1>
            <p className="mt-1 text-sm text-muted">{section.description}</p>
          </header>

          {active === "overview" ? (
            <Overview go={go} />
          ) : active === "practice" ? (
            <PracticeAdmin log={<PracticeLog />} />
          ) : resource ? (
            // key resets search, filter and editor when switching sections
            <ResourceManager key={resource.key} def={resource} />
          ) : null}

          {/* account (mobile) */}
          <div className="mt-12 border-t border-border pt-4 text-xs text-muted lg:hidden">
            <p className="font-mono">{email}</p>
            <p className="mt-1">{sessionNote(policy)}</p>
            <AccountLinks
              remember={!!policy?.remember}
              onExtend={() => setExtending(true)}
              onSignOut={signOut}
              onSignOutEverywhere={signOutEverywhere}
            />
          </div>
        </div>
      </main>

      {extending && <ExtendSession onClose={() => setExtending(false)} onExtended={setExtended} />}
    </div>
  );
}

function AccountLinks({
  remember,
  onExtend,
  onSignOut,
  onSignOutEverywhere,
}: {
  remember: boolean;
  onExtend: () => void;
  onSignOut: () => void;
  onSignOutEverywhere: () => void;
}) {
  const link = "underline-offset-4 hover:underline";
  return (
    <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
      <button type="button" onClick={onSignOut} className={`${link} font-medium text-fg`}>
        Sign out
      </button>
      {remember && (
        <button type="button" onClick={onExtend} className={`${link} text-easy`}>
          Extend 7 days
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          if (window.confirm("Sign out of the admin page on every device, including this one?")) onSignOutEverywhere();
        }}
        className={`${link} text-hard`}
        title="Use if you lost a device or signed in somewhere shared"
      >
        Sign out everywhere
      </button>
    </p>
  );
}
