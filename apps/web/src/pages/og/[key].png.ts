import type { APIRoute, GetStaticPaths } from "astro";
import { getCaseStudies, getPage } from "../../lib/content";
import { renderOgImage } from "../../lib/og-image";
import { site } from "../../site.config";

/** One OG image per page, generated at build time from the same content the page uses. */
export const getStaticPaths = (async () => {
  const [home, work, platform, contact, studies] = await Promise.all([
    getPage("home"),
    getPage("work"),
    getPage("platform"),
    getPage("contact"),
    getCaseStudies(),
  ]);
  return [
    { params: { key: "home" }, props: { title: home.data.heading, eyebrow: site.jobTitle } },
    { params: { key: "work" }, props: { title: work.data.heading, eyebrow: "Case studies" } },
    { params: { key: "platform" }, props: { title: platform.data.heading, eyebrow: "Platform" } },
    { params: { key: "contact" }, props: { title: contact.data.heading, eyebrow: "Contact" } },
    ...studies.map((s) => ({
      params: { key: `work-${s.id}` },
      props: { title: s.data.title, eyebrow: `Case study ${s.data.code}` },
    })),
  ];
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { title, eyebrow } = props as { title: string; eyebrow: string };
  const png = await renderOgImage(title, eyebrow);
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
