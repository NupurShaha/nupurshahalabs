import { getCaseStudies, getGuides, getPage, str } from "./content";
import { site } from "../site.config";

export interface OgCard {
  /** Key of the image under /og/<key>.png. */
  key: string;
  /** The large text on the image. */
  title: string;
  /** The small label above it, from the page's `ogLabel` string (home: the role line). */
  eyebrow: string;
}

/**
 * One OG image per page, built from the same content the page uses. The image route renders
 * these, and the layout uses the same title and label for og:image:alt.
 */
export async function getOgCards(): Promise<OgCard[]> {
  const [home, work, platform, contact, guidesPage, studies, guides] = await Promise.all([
    getPage("home"),
    getPage("work"),
    getPage("platform"),
    getPage("contact"),
    getPage("guides"),
    getCaseStudies(),
    getGuides(),
  ]);
  return [
    { key: "home", title: home.data.heading, eyebrow: site.jobTitle },
    { key: "work", title: work.data.heading, eyebrow: str(work, "ogLabel") },
    { key: "platform", title: platform.data.heading, eyebrow: str(platform, "ogLabel") },
    { key: "contact", title: contact.data.heading, eyebrow: str(contact, "ogLabel") },
    ...studies.map((s) => ({
      key: `work-${s.id}`,
      title: s.data.title,
      eyebrow: str(work, "useCaseOgLabel"),
    })),
    ...guides.map((g) => ({
      key: `guide-${g.id}`,
      title: g.data.title,
      eyebrow: str(guidesPage, "ogLabel"),
    })),
  ];
}
