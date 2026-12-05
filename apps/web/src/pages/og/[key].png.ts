import type { APIRoute, GetStaticPaths } from "astro";
import { getOgCards } from "../../lib/og-cards";
import { renderOgImage } from "../../lib/og-image";

/** One OG image per page, generated at build time (cards: src/lib/og-cards.ts). */
export const getStaticPaths = (async () => {
  const cards = await getOgCards();
  return cards.map(({ key, title, eyebrow }) => ({ params: { key }, props: { title, eyebrow } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { title, eyebrow } = props as { title: string; eyebrow: string };
  const png = await renderOgImage(title, eyebrow);
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
