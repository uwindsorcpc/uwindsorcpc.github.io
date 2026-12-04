/**
 * Loads the file-based content in /content: club settings, the About page,
 * the roadmap and resources, and the code templates.
 *
 * Events, team, contests, problems, FAQ and sign-ups live in the Supabase
 * database instead and are edited from /admin (see src/lib/db).
 */
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";

import siteJson from "@content/site.json";
import resourcesJson from "@content/resources.json";

export { isPlaceholder } from "./placeholder";

const CONTENT_DIR = path.join(process.cwd(), "content");

export type SocialIcon = "discord" | "instagram" | "github" | "linkedin" | "email" | "website";

export const site = siteJson as {
  showSampleContentBanner: boolean;
  name: string;
  fullName: string;
  url: string;
  description: string;
  email: string;
  discordUrl: string;
  socials: { label: string; icon: SocialIcon; url: string }[];
  home: {
    headline: string;
    pitch: string;
    highlights: { title: string; text: string }[];
    /** The three reasons to join, shown near the bottom of the homepage. `featured` gets the accent rule. */
    paths: { title: string; text: string; link: { label: string; href: string }; featured?: boolean }[];
  };
};

export type LinkItem = { label: string; url: string };
export type PlatformPage = { name: string; url: string; intro: string; tips: string[] };
export const resources = resourcesJson as {
  roadmap: { title: string; duration?: string; text: string; links?: LinkItem[] }[];
  platforms: { name: string; url: string; text: string; slug?: "kattis" | "codeforces" | "leetcode" }[];
  platformPages: Record<"kattis" | "codeforces" | "leetcode", PlatformPage>;
  books: { name: string; author?: string; url: string; text: string }[];
};

export function readTemplate(file: "template.cpp" | "template.java" | "template.py"): string {
  return fs.readFileSync(path.join(CONTENT_DIR, "templates", file), "utf8");
}

/** Renders a Markdown file from /content to HTML (content is written by the execs). */
export function readMarkdown(file: string): string {
  const md = fs.readFileSync(path.join(CONTENT_DIR, file), "utf8").replace(/<!--[\s\S]*?-->/g, "");
  const html = marked.parse(md, { async: false });
  // Give each section heading an id, so other pages can link to it (e.g. /about#who-its-for).
  return html.replace(/<h2>(.*?)<\/h2>/g, (_, text: string) => {
    const id = text
      .replace(/<[^>]+>|&[^;]+;/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    return `<h2 id="${id}">${text}</h2>`;
  });
}
