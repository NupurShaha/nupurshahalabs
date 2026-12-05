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
    /** Words inside the card's animated drawing (see src/lib/drawings.ts for the keys). */
    drawingLabels: z.record(z.string(), text).default({}),
    /** The matching use case page (a case study slug): a second link on the card. */
    useCase: z.string().optional(),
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
    code: z.string().regex(/^UC-\d{2}$/),
    /** The H1, cards, breadcrumbs and share image. */
    title: text,
    /** The lede and card text. */
    summary: text,
    /** Search fields: the <title> (site name is added) and meta description, when they differ. */
    seoTitle: text.optional(),
    description: text.optional(),
    tags: z.array(z.enum(caseStudyTags)).min(1),
    stack: z.array(text).min(1),
    /** Keep [[METRIC: ...]] until the owner supplies a number they can defend. */
    outcome: text,
    proof: link,
    /** The line icon on the home page's Selected work accordion. */
    icon: z.enum(["platform", "data", "portal", "pipeline", "shield", "calendar"]),
    /** Show site.credentials in the facts row (from site.config.ts, never copied here). */
    showCredentials: z.boolean().default(false),
    /** Other use cases to link at the end of the page (case study slugs). */
    related: z.array(z.string()).default([]),
    order: z.number().int(),
    draft: z.boolean().default(false),
  }),
});

/**
 * Guides (SEO-6): problem-led articles from first-hand work, each tied to one use case page.
 * A guide is a draft until the owner has supplied and approved its substance. Drafts are built
 * only by the dev server (marked and noindex), never in production.
 */
const guides = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/guides" }),
  schema: z
    .object({
      /** The H1 and share title. */
      title: text,
      /** The <title> (site name is added) when it should differ from the H1. */
      seoTitle: text.optional(),
      /** Meta description and the line under the H1. */
      description: text,
      /** Omit for the site owner (site.name). */
      author: text.optional(),
      /** Required once the guide is published. */
      published: z.coerce.date().optional(),
      /** Set only when the substance changed, not for typo fixes. */
      updated: z.coerce.date().optional(),
      /** The use case page this guide supports (a case study slug). */
      useCase: z.string(),
      /** The search problem it answers, for planning only; never rendered. */
      queryCluster: text,
      draft: z.boolean().default(true),
    })
    .refine((g) => g.draft || g.published, {
      message: "A published guide needs a published date.",
    }),
});

const waysToWork = defineCollection({
  loader: file("./src/content/ways-to-work.yaml"),
  schema: z.object({
    label: text,
    title: text,
    body: text,
    /**
     * The small drawing of the engagement's shape: bars as widths (percent of the panel), drawn
     * left to right. The last bar is yellow: the moment the client gets something.
     */
    shape: z.object({
      bars: z.array(z.number().min(2).max(40)).min(2).max(8),
      caption: text,
    }),
    order: z.number().int(),
  }),
});

/** The tool strip under the services: names only, all of them used somewhere on the site. */
const tools = defineCollection({
  loader: file("./src/content/tools.yaml"),
  schema: z.object({
    name: text,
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
    /** The step's caption under the drawing: a heading and one or two sentences. */
    title: text,
    body: text,
    /** One or two words for the progress rail above the drawing. */
    rail: text,
    /** The step on the orientation screen's seven-step flow: a label and a short note. */
    flow: z.object({ label: text, note: text }),
    /**
     * Engineering-drawing annotations for this step: a card in the side margin with a leader
     * line to a named point of the drawing (ANCHORS in src/lib/stage-scene.ts). `y` is the
     * card's centre as a share of the drawing area's height. Hidden below 1000px.
     */
    notes: z
      .array(
        z.object({
          side: z.enum(["left", "right"]),
          y: z.number().min(0).max(1),
          anchor: z.string().min(1),
          /** A short mono label, such as a command or a manifest field. */
          code: text,
          body: text,
        }),
      )
      .max(3)
      .default([]),
    /** Service ids this step proves. Not shown in the story since v2; checked so links stay valid. */
    services: z.array(z.string()).default([]),
    /** Command lines for this step. Not shown since v2 (no terminal in the story); kept for now. */
    terminal: z.array(z.string().min(1)).min(1),
    /** The last step shows live KPIs and the two closing buttons. */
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

/** Template strings: text that may hold {name} markers filled in at runtime. */
const lines = z.array(z.string().refine(noDashes, { message: "Use no em or en dashes in copy." }));

/** Copy for the read-only console (#inside). One entry, id "console". */
const consoleCopy = defineCollection({
  loader: file("./src/content/console.yaml"),
  schema: z.object({
    heading: text,
    lede: text,
    sourceNotes: z.object({ mock: text, snapshot: text, live: text }),
    status: z.object({ mock: text, snapshot: text, live: text, synced: text, loading: text }),
    tabs: z.object({ cluster: text, delivery: text, traffic: text, data: text, terminal: text }),
    tabsLabel: text,
    strings: z.record(z.string(), text),
    terminal: z.object({
      greeting: lines,
      help: lines,
      whoami: lines,
      forbidden: lines,
      unknown: text,
      paused: lines,
    }),
    safety: z
      .array(
        z.object({ icon: z.enum(["lock", "fields", "edge", "shield"]), title: text, body: text }),
      )
      .length(4),
  }),
});

/** Interface strings shared by every page (header, buttons). One entry, id "ui". */
const ui = defineCollection({
  loader: file("./src/content/ui.yaml"),
  schema: z.object({
    skipLink: text,
    navLabel: text,
    /** The button that opens the navigation on narrow screens. */
    menuLabel: text,
    footerNavLabel: text,
    copyEmail: text,
    copied: text,
    copiedAnnounce: text,
  }),
});

/** Nodes on the first screen's request path, in route order. The script places each by its key. */
export const landingNodeKeys = [
  "users",
  "edge",
  "gateway",
  "api",
  "workers",
  "queue",
  "postgres",
  "cache",
  "metrics",
] as const;

const landingNode = z.object({ name: text, caption: text });
/** A label with a {name} marker for the node it belongs to. */
const nodeLabel = text.refine((v) => v.includes("{name}"), {
  message: "Keep the {name} marker in this label.",
});

/** Copy inside the first screen's background (src/scripts/landing.ts). One entry, id "landing". */
const landing = defineCollection({
  loader: file("./src/content/landing.yaml"),
  schema: z.object({
    hint: text,
    rollingOut: nodeLabel,
    scalingOut: nodeLabel,
    nodes: z.object(
      Object.fromEntries(landingNodeKeys.map((k) => [k, landingNode])) as Record<
        (typeof landingNodeKeys)[number],
        typeof landingNode
      >,
    ),
  }),
});

export const collections = {
  services,
  "case-studies": caseStudies,
  guides,
  "ways-to-work": waysToWork,
  tools,
  faq,
  chapters,
  pages,
  console: consoleCopy,
  ui,
  landing,
};
