import type { APIRoute } from "astro";
import { buildInfo } from "../../lib/build-info";
import { site } from "../../site.config";

/**
 * security.txt (RFC 9116): where to report a security issue on this site. Contact and Expires are
 * required; Expires is the build date plus site.securityTxtDays, so each deploy renews it.
 */
export const GET: APIRoute = () => {
  const days = site.securityTxtDays;
  if (!days || days <= 0) return new Response(null, { status: 404 });
  const expires = new Date(buildInfo.builtAt.getTime() + days * 86_400_000);
  const body = [
    `Contact: mailto:${site.contact.email}`,
    `Expires: ${expires.toISOString().replace(/\.\d{3}Z$/, "Z")}`,
    "Preferred-Languages: en",
    `Canonical: https://${site.domain}/.well-known/security.txt`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
