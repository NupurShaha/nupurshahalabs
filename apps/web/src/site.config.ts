/**
 * Everything about the brand, contact details and feature switches lives here.
 * Components read from this file and never hard-code these values.
 * Page and section copy lives in src/content/.
 */

export interface NavLink {
  label: string;
  href: string;
  /**
   * Home page section this link follows with the scroll spy. Defaults to the id in a "/#id" href.
   * The section is the element with data-nav-section="<id>", or else the element with that id.
   */
  section?: string;
}

export interface SiteConfig {
  /** Shown in the header, page titles and structured data. */
  name: string;
  /** Bare domain, no protocol. Used for canonical URLs and the sitemap. */
  domain: string;
  /** One-line description used as the default meta description. */
  description: string;
  /** Short role line used in structured data and the OG image. */
  jobTitle: string;
  locale: string;
  location: { city: string; region: string; country: string; countryCode: string };
  contact: {
    email: string;
    /**
     * The booking page, as a plain link (no booking script or embed, so the CSP stays as it is).
     * Empty: every "Book a call" button falls back to an email.
     */
    bookingUrl: string;
    linkedinUrl: string;
    githubUrl: string;
    /** Empty hides the Status link in the footer. */
    statusUrl: string;
    /** Subject line used by mailto links. */
    emailSubject: string;
  };
  hours: {
    /** Short line used in the header area of the contact band and the contact page. */
    summary: string;
    replyTime: string;
    /** Availability sentence. Keep the [[AVAILABILITY]] marker until the owner gives the wording. */
    availability: string;
    /**
     * Working hours for the contact band's clock, in the time zone below (24-hour clock, end
     * excluded). The clock says whether it is inside these hours right now.
     */
    workday: { timeZone: string; start: number; end: number };
  };
  credentials: string[];
  pricing: string;
  /**
   * IndexNow key (8 to 128 letters, digits or dashes). Public by design: it is served at
   * /indexnow.txt so Bing and other IndexNow engines can check that a URL submission comes from
   * this site. Used only by the manual workflow .github/workflows/indexnow.yml. Empty turns the
   * key file off.
   */
  indexNowKey: string;
  nav: NavLink[];
  primaryCta: { label: string; shortLabel: string };
  footer: {
    /**
     * The build line in the footer. {sha} is the short commit, {date} the build date (optional).
     * Keep it to what the pipeline really does.
     */
    provenance: string;
  };
  features: {
    /**
     * The live background on the home page's first screen: an instance grid with the request path
     * running through it. Off: the headline sits on plain white.
     */
    landingTraffic: boolean;
    /**
     * The build story's camera: each step eases the drawing onto its parts (zoom up to 1.35).
     * Off (the approved design): steps only dim the other parts and the drawing stays put.
     */
    storyCamera: boolean;
    /**
     * The build story settles on its steps: when a scroll gesture ends inside the story, the page
     * glides on to the next step in that direction, so a small scroll is enough and no step is
     * left half way. Off: free scrolling.
     */
    storySnap: boolean;
    /** Read-only cluster console on the home page. */
    liveConsole: boolean;
    /** The "Delete a demo pod" button inside the console. */
    chaosButton: boolean;
    /**
     * Where console numbers come from. "mock": labelled sample data (until the gateway exists).
     * "auto": the live gateway, then the last snapshot, then sample data.
     */
    liveData: "mock" | "auto";
    /**
     * Cloudflare Turnstile site key (public) for the chaos button. Its secret is a SealedSecret in
     * the gateway namespace (docs/runbooks/live-data.md). Empty: the button stays off when live.
     */
    turnstileSiteKey: string;
  };
}

export const site: SiteConfig = {
  name: "Nupur Shaha",
  domain: "nupurshahalabs.work",
  description:
    "DevOps, SRE and cloud consultant. I build and run the cloud your product depends on: Kubernetes, CI/CD and GitOps, observability, security and cost, on AWS and GCP.",
  jobTitle: "DevOps and Site Reliability Engineering Consultant",
  locale: "en_US",
  location: { city: "Pune", region: "Maharashtra", country: "India", countryCode: "IN" },
  contact: {
    email: "shahns079@gmail.com",
    bookingUrl: "https://calendly.com/nupur-shaha/free-discovery-call",
    linkedinUrl: "https://www.linkedin.com/in/nupur-shaha",
    githubUrl: "https://github.com/NupurShaha",
    statusUrl: "",
    emailSubject: "Free 30-minute call",
  },
  hours: {
    summary: "Based in Pune, working in IST, with US hours available.",
    replyTime: "I usually reply within one working day.",
    availability: "[[AVAILABILITY]]",
    workday: { timeZone: "Asia/Kolkata", start: 9, end: 19 },
  },
  credentials: [
    "Google Cloud Professional Cloud Architect",
    "Google Cloud Associate Cloud Engineer",
    "6+ years running production",
  ],
  pricing: "Pricing on request. Every engagement starts with a free 30-minute call.",
  indexNowKey: "b51138cf52c4a67a2b7083aa6c3588fd",
  nav: [
    { label: "Services", href: "/#services" },
    { label: "How it's built", href: "/#build" },
    { label: "Work", href: "/work", section: "work" },
    { label: "Live platform", href: "/#inside" },
    { label: "Ways to work", href: "/#ways" },
    { label: "Contact", href: "/contact", section: "contact" },
  ],
  primaryCta: { label: "Book a free 30-minute call", shortLabel: "Book a call" },
  footer: {
    provenance: "Deployed from {sha} via Argo CD, image signed, built {date}",
  },
  features: {
    landingTraffic: true,
    storyCamera: false,
    storySnap: true,
    liveConsole: true,
    chaosButton: true,
    liveData: "auto",
    turnstileSiteKey: "0x4AAAAAAGglfsIVu5lxS6ff",
  },
};

/** Where "Book a call" goes: the booking tool if set, otherwise an email. */
export function bookingHref(config: SiteConfig = site): string {
  if (config.contact.bookingUrl) return config.contact.bookingUrl;
  return mailtoHref(config.contact.emailSubject, config);
}

export function mailtoHref(subject: string, config: SiteConfig = site): string {
  return `mailto:${config.contact.email}?subject=${encodeURIComponent(subject)}`;
}

/** True when a value still holds an owner placeholder such as [[METRIC]]. */
export function isPlaceholder(value: string): boolean {
  return /\[\[[^\]]+\]\]/.test(value);
}

/** The home page section a nav link follows, if any (see NavLink.section). */
export function navSection(link: NavLink): string | undefined {
  return link.section ?? (link.href.startsWith("/#") ? link.href.slice(2) : undefined);
}

export const siteUrl = `https://${site.domain}`;
