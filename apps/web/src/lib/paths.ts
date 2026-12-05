import { siteUrl } from "../site.config";

/**
 * The public path of a built page. With build.format "file" Astro builds "/work.html" and
 * "/index.html", but nginx serves them as "/work" and "/", and the sitemap and every link use
 * those clean forms.
 */
export function publicPath(pathname: string): string {
  return pathname.replace(/(\/index)?\.html$/, "").replace(/\/$/, "") || "/";
}

/** Absolute clean URL of a page, for canonical, og:url and structured data. */
export function absoluteUrl(path: string): string {
  const clean = publicPath(path);
  return clean === "/" ? `${siteUrl}/` : `${siteUrl}${clean}`;
}
