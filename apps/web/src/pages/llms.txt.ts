import type { APIRoute } from "astro";
import { getCaseStudies, getPage, str } from "../lib/content";
import { absoluteUrl } from "../lib/paths";
import { bookingHref, site } from "../site.config";

/** Markdown has no use for line breaks inside a paragraph from the YAML folding. */
const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

/** /llms.txt: who this is, what is offered and where to read more (llmstxt.org format). */
export const GET: APIRoute = async () => {
  const [copy, home, work, platform, contact, studies] = await Promise.all([
    getPage("llms"),
    getPage("home"),
    getPage("work"),
    getPage("platform"),
    getPage("contact"),
    getCaseStudies(),
  ]);
  const link = (name: string, path: string, note: string) =>
    `- [${name}](${absoluteUrl(path)}): ${oneLine(note)}`;
  const profiles = [site.contact.githubUrl, site.contact.linkedinUrl].filter(Boolean);
  const credentials = site.credentials.filter((c) => c.startsWith("Google Cloud"));

  const lines = [
    `# ${site.name}`,
    "",
    `> ${oneLine(site.description)}`,
    "",
    `${oneLine(home.data.lede ?? "")} ${site.hours.summary} ${site.pricing}`,
    "",
    `${str(copy, "credentialsLabel")}: ${credentials.join(", ")}.`,
    "",
    `## ${str(copy, "servicesHeading")}`,
    "",
    link(work.data.heading, "/work", work.data.description),
    ...studies.map((s) => link(s.data.title, `/work/${s.id}`, s.data.summary)),
    "",
    `## ${str(copy, "proofHeading")}`,
    "",
    link(platform.data.title, "/platform", platform.data.description),
    "",
    `## ${str(copy, "contactHeading")}`,
    "",
    `- [${str(copy, "bookLabel")}](${bookingHref("llms-txt")})`,
    link(contact.data.title, "/contact", contact.data.description),
    `- ${str(copy, "emailLabel")}: ${site.contact.email}`,
    ...profiles.map((url) => `- ${url}`),
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
