import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";

/** Copy rule: no em or en dashes anywhere in content. The build fails if one slips in. */
const dashPattern = new RegExp("[\\u2013\\u2014]");
const noDashes = (value: string) => !dashPattern.test(value);
const text = z.string().min(1).refine(noDashes, { message: "Use no em or en dashes in copy." });

const link = z.object({
  label: text,
  href: z.string().min(1),
  /** Optional console tab the link opens (phase 3 and 5). */
  tab: z.enum(["cluster", "delivery", "traffic", "data", "terminal"]).optional(),
});

/** Keys of the animated drawings on the service cards (built in phase 3). */
export const drawingKeys = [
  "migration",
  "iac",
  "kubernetes",
  "cicd",
  "platform",
  "observability",
  "oncall",
  "security",
  "cost",
] as const;

const services = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/services" }),
  schema: z.object({
    title: text,
    pitch: text,
    bullets: z.array(text).min(1).max(5),
    timeline: text,
    proof: link,
    drawing: z.enum(drawingKeys),
    order: z.number().int(),
  }),
});

export const caseStudyTags = [
  "Kubernetes",
  "CI/CD",
  "Observability",
  "Data",
  "Security",
  "Networking",
] as const;

const caseStudies = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/case-studies" }),
  schema: z.object({
    code: z.string().regex(/^CS-\d{2}$/),
    title: text,
    summary: text,
    tags: z.array(z.enum(caseStudyTags)).min(1),
    stack: z.array(text).min(1),
    /** Keep [[METRIC: ...]] until the owner supplies a number they can defend. */
    outcome: text,
    proof: link,
    order: z.number().int(),
    draft: z.boolean().default(false),
  }),
});

const waysToWork = defineCollection({
  loader: file("./src/content/ways-to-work.yaml"),
  schema: z.object({
    label: text,
    title: text,
    body: text,
    order: z.number().int(),
  }),
});

const faq = defineCollection({
  loader: file("./src/content/faq.yaml"),
  schema: z.object({
    question: text,
    answer: text,
    order: z.number().int(),
  }),
});

const chapters = defineCollection({
  loader: file("./src/content/chapters.yaml"),
  schema: z.object({
    order: z.number().int().min(1).max(7),
    title: text,
    body: text,
    /** Service links shown as tags under the chapter. Values are service ids. */
    services: z.array(z.string()).default([]),
    /** Lines typed into the small terminal under the drawing. A leading "$ " marks a command. */
    terminal: z.array(z.string().min(1)).min(1),
    /** The last chapter shows live KPIs and the two closing buttons. */
    live: z.boolean().default(false),
  }),
});

/** Copy for standalone pages and page sections (home intro, contact band, platform). */
const pages = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/pages" }),
  schema: z.object({
    title: text,
    description: text,
    heading: text,
    lede: text.optional(),
    /** Free-form short strings for a page (button labels, small notes). */
    strings: z.record(z.string(), text).default({}),
  }),
});

export const collections = {
  services,
  "case-studies": caseStudies,
  "ways-to-work": waysToWork,
  faq,
  chapters,
  pages,
};
