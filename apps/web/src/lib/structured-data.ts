import { site, siteUrl } from "../site.config";
import { absoluteUrl } from "./paths";

type Node = Record<string, unknown>;

const personId = `${siteUrl}/#person`;
const organizationId = `${siteUrl}/#organization`;
const websiteId = `${siteUrl}/#website`;
const areaServed = "Worldwide";

/**
 * The site-wide graph (Person and Organization) plus any page-level nodes. Every fact comes
 * from site.config.ts or the content files.
 */
export function structuredData(pageNodes: Node[] = []): Node {
  const sameAs = [site.contact.githubUrl, site.contact.linkedinUrl].filter(Boolean);
  const address = {
    "@type": "PostalAddress",
    addressLocality: site.location.city,
    addressRegion: site.location.region,
    addressCountry: site.location.countryCode,
  };
  const person = {
    "@type": "Person",
    "@id": personId,
    name: site.name,
    jobTitle: site.jobTitle,
    url: `${siteUrl}/`,
    email: `mailto:${site.contact.email}`,
    hasCredential: site.credentials
      .filter((c) => c.startsWith("Google Cloud"))
      .map((name) => ({ "@type": "EducationalOccupationalCredential", name })),
    address,
    worksFor: { "@id": organizationId },
    ...(sameAs.length ? { sameAs } : {}),
  };
  // A remote, one-person practice: Organization, not a LocalBusiness type (those describe a
  // place customers visit).
  const organization = {
    "@type": "Organization",
    "@id": organizationId,
    name: site.name,
    description: site.description,
    url: `${siteUrl}/`,
    email: site.contact.email,
    founder: { "@id": personId },
    areaServed,
    address,
    ...(sameAs.length ? { sameAs } : {}),
  };
  return { "@context": "https://schema.org", "@graph": [person, organization, ...pageNodes] };
}

/** The WebSite entity, for the home page only (Google reads the site name from it there). */
export function websiteNode(): Node {
  return {
    "@type": "WebSite",
    "@id": websiteId,
    name: site.name,
    url: `${siteUrl}/`,
    inLanguage: site.locale.replace("_", "-"),
    publisher: { "@id": personId },
  };
}

/** A service offered on its own page, provided by the Person. */
export function serviceNode(service: { name: string; description: string; path: string }): Node {
  const url = absoluteUrl(service.path);
  return {
    "@type": "Service",
    "@id": `${url}#service`,
    name: service.name,
    description: service.description,
    url,
    provider: { "@id": personId },
    areaServed,
  };
}

/** Breadcrumbs from the home page down to the current page; the last item is the page itself. */
/** A guide: an Article written by the Person, about the matching service. */
export function articleNode(article: {
  headline: string;
  description: string;
  path: string;
  published?: Date;
  updated?: Date;
  servicePath: string;
}): Node {
  const url = absoluteUrl(article.path);
  return {
    "@type": "Article",
    "@id": `${url}#article`,
    headline: article.headline,
    description: article.description,
    url,
    mainEntityOfPage: url,
    author: { "@id": personId },
    publisher: { "@id": personId },
    ...(article.published ? { datePublished: article.published.toISOString() } : {}),
    ...(article.updated ? { dateModified: article.updated.toISOString() } : {}),
    about: { "@id": `${absoluteUrl(article.servicePath)}#service` },
  };
}

export function breadcrumbNode(trail: { name: string; path: string }[]): Node {
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/** The home page FAQ, word for word as it shows on the page (src/content/faq.yaml). */
export function faqNode(items: { question: string; answer: string }[]): Node {
  return {
    "@type": "FAQPage",
    "@id": `${siteUrl}/#faq`,
    mainEntity: items.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}
