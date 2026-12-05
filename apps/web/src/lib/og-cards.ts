import { getCaseStudies, getPage } from "./content";
import { site } from "../site.config";

export interface OgCard {
  /** Key of the image under /og/<key>.png. */
  key: string;
  /** The large text on the image. */
  title: string;
  /** The small label above it. */
  eyebrow: string;
}

/**
 * One OG image per page, built from the same content the page uses. The image route renders
 * these, and the layout uses the same title and label for og:image:alt.
 */
export async function getOgCards(): Promise<OgCard[]> {
  const [home, work, platform, contact, studies] = await Promise.all([
    getPage("home"),
    getPage("work"),
    getPage("platform"),
    getPage("contact"),
    getCaseStudies(),
  ]);
  return [
    { key: "home", title: home.data.heading, eyebrow: site.jobTitle },
    { key: "work", title: work.data.heading, eyebrow: "Case studies" },
    { key: "platform", title: platform.data.heading, eyebrow: "Platform" },
    { key: "contact", title: contact.data.heading, eyebrow: "Contact" },
    ...studies.map((s) => ({
      key: `work-${s.id}`,
      title: s.data.title,
      eyebrow: `Case study ${s.data.code}`,
    })),
  ];
}
