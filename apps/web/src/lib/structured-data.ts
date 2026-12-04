import { site, siteUrl } from "../site.config";

/** Person and ProfessionalService structured data, built only from site.config.ts. */
export function structuredData(): Record<string, unknown> {
  const sameAs = [site.contact.githubUrl, site.contact.linkedinUrl].filter(Boolean);
  const person = {
    "@type": "Person",
    "@id": `${siteUrl}/#person`,
    name: site.name,
    jobTitle: site.jobTitle,
    url: siteUrl,
    email: `mailto:${site.contact.email}`,
    hasCredential: site.credentials
      .filter((c) => c.startsWith("Google Cloud"))
      .map((name) => ({ "@type": "EducationalOccupationalCredential", name })),
    address: {
      "@type": "PostalAddress",
      addressLocality: site.location.city,
      addressRegion: site.location.region,
      addressCountry: site.location.countryCode,
    },
    ...(sameAs.length ? { sameAs } : {}),
  };
  const service = {
    "@type": "ProfessionalService",
    "@id": `${siteUrl}/#service`,
    name: site.name,
    description: site.description,
    url: siteUrl,
    email: site.contact.email,
    founder: { "@id": `${siteUrl}/#person` },
    areaServed: "Worldwide",
    address: person.address,
  };
  return { "@context": "https://schema.org", "@graph": [person, service] };
}
