import { getCollection, getEntry, type CollectionEntry } from "astro:content";

const byOrder = <T extends { data: { order: number } }>(a: T, b: T) => a.data.order - b.data.order;

export async function getServices(): Promise<CollectionEntry<"services">[]> {
  return (await getCollection("services")).sort(byOrder);
}

export async function getCaseStudies(): Promise<CollectionEntry<"case-studies">[]> {
  return (await getCollection("case-studies", ({ data }) => !data.draft)).sort(byOrder);
}

/**
 * Guides, newest first. Drafts only in the dev server, so the owner can review outlines on
 * localhost while production builds published guides only.
 */
export async function getGuides(): Promise<CollectionEntry<"guides">[]> {
  const guides = await getCollection("guides", ({ data }) => !data.draft || import.meta.env.DEV);
  return guides.sort(
    (a, b) => (b.data.published?.getTime() ?? 0) - (a.data.published?.getTime() ?? 0),
  );
}

export async function getChapters(): Promise<CollectionEntry<"chapters">[]> {
  return (await getCollection("chapters")).sort(byOrder);
}

export async function getWaysToWork(): Promise<CollectionEntry<"ways-to-work">[]> {
  return (await getCollection("ways-to-work")).sort(byOrder);
}

export async function getTools(): Promise<CollectionEntry<"tools">[]> {
  return (await getCollection("tools")).sort(byOrder);
}

export async function getFaq(): Promise<CollectionEntry<"faq">[]> {
  return (await getCollection("faq")).sort(byOrder);
}

/** A page's copy. Fails the build if the file is missing, so a typo never ships a blank page. */
export async function getPage(id: string): Promise<CollectionEntry<"pages">> {
  const page = await getEntry("pages", id);
  if (!page) throw new Error(`Missing page copy: src/content/pages/${id}.md`);
  return page;
}

/** Read a short string from a page's `strings`, failing the build if it is missing. */
export function str(page: CollectionEntry<"pages">, key: string): string {
  const value = page.data.strings[key];
  if (value === undefined) throw new Error(`Missing string "${key}" in pages/${page.id}.md`);
  return value;
}

/** Interface strings shared by every page. Fails the build if src/content/ui.yaml is missing. */
export async function getUi(): Promise<CollectionEntry<"ui">["data"]> {
  const ui = await getEntry("ui", "ui");
  if (!ui) throw new Error("Missing interface copy: src/content/ui.yaml");
  return ui.data;
}

/** Copy for the first screen's background. Fails the build if src/content/landing.yaml is missing. */
export async function getLanding(): Promise<CollectionEntry<"landing">["data"]> {
  const landing = await getEntry("landing", "landing");
  if (!landing) throw new Error("Missing landing copy: src/content/landing.yaml");
  return landing.data;
}
