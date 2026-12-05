import type { APIRoute } from "astro";
import { site } from "../site.config";

/**
 * The IndexNow key file. Search engines that receive a URL submission fetch this file and check
 * that it holds the submitted key. Not linked from any page and not in the sitemap.
 */
export const GET: APIRoute = () => {
  if (!site.indexNowKey) return new Response(null, { status: 404 });
  return new Response(`${site.indexNowKey}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
