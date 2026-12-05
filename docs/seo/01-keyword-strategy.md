# SEO-1 Positioning, audience and keyword research: Part A findings

Date: 2026-12-05. Branch: `seo/program`. Nothing on the site was changed in this phase.

Search evidence comes from live web searches run on 2026-12-05 (US results, one search per query,
listed in section 9). **No search volumes, difficulty scores or rankings were measured**: there is
no Search Console data yet (owner answer to Q3) and no keyword tool. Every "evidence" cell below
describes what kind of pages ranked, not how many people search.

## Summary

The broad hiring terms ("freelance DevOps engineer", "GCP consultant freelance", "GitHub Actions
CI/CD setup") are owned by marketplaces (Upwork, Fiverr, Toptal, MentorCruise, Freelancer) and a
new one-person site will not beat them soon. The winnable ground is narrower and better aligned
with what the owner sells: **"fractional DevOps" and "DevOps consultant for SaaS" searches**, where
small consultancies' own pages rank, and **specific, high-stakes projects** (production database
migrations, SOC 2 and ISO 27001 infrastructure readiness), where results are mostly how-to articles
with few consultant pages, so a credible first-hand service page can stand out.

Recommendation: **no new service pages yet.** The four existing use case pages already read as
service pages and match the four strongest clusters. Re-aim each one at its cluster (title, H1,
intro, internal links) in SEO-3, turn `/work` into a clear services hub, and leave the problem-led
long tail to a small number of guides in SEO-6. One new page (Kubernetes on GKE and EKS) is a
candidate for later, only if the owner can supply first-hand detail for it.

## 1. Buyer profiles

Written from the business context in SEO-PROGRAM.md and the site's own copy. These are working
hypotheses for targeting, not research findings.

| Buyer                                           | Trigger event                                                                             | Problem in their words                                                            | What they fear                                               | Evidence they need                                                                                         | What they search, by stage                                                                                                                                                |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **B1. SaaS founder or CTO, seed to Series A**   | The only DevOps person left; deploys are scary; a customer asks about uptime or security  | "Nobody owns our infrastructure." "We need senior help but not a full-time hire." | Hiring wrong, lock-in to one person, a costly outage         | Has done this for similar SaaS teams, clear scope and price model, will hand over and document             | Problem: "do we need a DevOps engineer". Solution: "fractional DevOps", "DevOps retainer". Shortlist: "DevOps consultant for SaaS startups", "fractional DevOps engineer" |
| **B2. VP or head of engineering, growing team** | A project the team cannot staff: a migration, a cluster rebuild, an audit deadline        | "We need this migration done safely by next quarter."                             | Downtime, data loss, a contractor who leaves a mess          | Specific past projects of the same shape, a method (runbook, rollback, validation), references or proof    | Problem: "Postgres major upgrade downtime". Solution: "zero downtime MySQL to PostgreSQL migration". Shortlist: "database migration consultant", "Kubernetes consultant"  |
| **B3. Engineering manager with an audit date**  | Enterprise security questionnaire, first SOC 2 Type II or ISO 27001 audit, audit findings | "The auditor wants evidence of access reviews and logging on our cloud."          | Failing the audit, losing the deal, controls nobody keeps up | Has led the infrastructure side of real audits, knows which controls apply, leaves evidence the team keeps | Problem: "SOC 2 infrastructure controls AWS". Solution: "SOC 2 readiness infrastructure". Shortlist: "SOC 2 DevOps consultant"                                            |
| **B4. Team with an urgent problem**             | A broken pipeline, pods crashing after an upgrade, a logging or cloud bill that jumped    | "GKE pods stuck pending after upgrade." "Our Loki bill tripled."                  | It gets worse before anyone can look at it                   | Clear sign the person has fixed this exact thing; a fast way to make contact                               | Almost always problem-led and informational first: error messages, "how to reduce", "why". Hiring intent appears only after self-help fails                               |

What this means for the site: B1 and B2 drive the commercial pages, B3 has a clear, narrow service
page, and B4 is reached through guides (SEO-6) that link to the matching service.

## 2. Seed topic validation

Fit: **High** (the owner sells it and the site already proves it), **Medium** (sells it, little
on-site proof), **Low** (not sold, or impossible to win). Priority: **P1** target now, **P2** target
in SEO-3 or SEO-6, **Park** not now.

| #   | Term (seed)                                        | Cluster                     | Intent                  | Evidence seen in results (2026-12-05)                                                                                                                              | Fit    | Priority | Target page                                   | Status                                     |
| --- | -------------------------------------------------- | --------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | -------- | --------------------------------------------- | ------------------------------------------ |
| 1   | fractional DevOps engineer                         | High-intent commercial      | Hire and compare        | Mix of a marketplace (Go Fractional) and small consultancies' own pages and blog posts on "fractional vs full-time"; Fiverr and Upwork gigs lower down             | High   | P1       | `/work/fractional-devops-retainer`            | Keep                                       |
| 2   | DevOps consultant for SaaS (startups)              | High-intent commercial      | Hire                    | Boutique consultancy pages aimed at SaaS ("DevOps for SaaS startups"), Clutch profiles, Fiverr and Upwork gigs                                                     | High   | P1       | `/` (home)                                    | Keep                                       |
| 3   | DevOps retainer, ongoing DevOps support            | High-intent commercial      | Compare price and model | Vendor blog posts on retainer pricing and "retainer vs project", marketplace retainers                                                                             | High   | P1       | `/work/fractional-devops-retainer`            | Merge with #1                              |
| 4   | freelance DevOps engineer                          | High-intent commercial      | Hire through a platform | Almost all marketplaces: Freelancer, Upwork, Toptal, MentorCruise, Contra, Arc                                                                                     | Medium | Park     | (home covers it in passing)                   | Park: marketplace-owned                    |
| 5   | DevOps consultant (generic)                        | High-intent commercial      | Hire                    | Not searched separately; the SaaS variant (#2) already showed marketplaces and agencies. Generic form is broader and harder                                        | Medium | Park     | `/`                                           | Park as a primary target                   |
| 6   | production database migration consultant           | Service-specific            | Hire for a project      | Results for Postgres zero-downtime migration are mostly how-to articles (DEV, freeCodeCamp, company engineering blogs), one Postgres consultancy page, Fiverr gigs | High   | P1       | `/work/production-database-migrations`        | Keep                                       |
| 7   | zero downtime MySQL to PostgreSQL migration        | Service-specific, long tail | Learn, then hire        | Managed services (Google DMS, AWS DMS), vendor how-tos (Percona, Bytebase, Estuary), one company write-up. Few service pages                                       | High   | P2       | Use case page now, guide in SEO-6             | Keep                                       |
| 8   | SOC 2 / ISO 27001 infrastructure readiness         | Service-specific            | Hire for a deadline     | AWS Marketplace consulting listings, Upwork and Fiverr gigs, one long engineer guide (freeCodeCamp)                                                                | High   | P1       | `/work/security-audit-readiness`              | Keep (owner has led SOC 2 Type II and ISO) |
| 9   | cloud infrastructure management (AWS and GCP)      | High-intent commercial      | Hire ongoing            | Not searched separately; overlaps #2 and #12                                                                                                                       | High   | P1       | `/work/cloud-infrastructure-management`       | Keep                                       |
| 10  | GCP cloud consultant                               | High-intent commercial      | Hire through a platform | Marketplaces only (Fiverr, Freelancer, MentorCruise, YunoJuno, Malt)                                                                                               | High   | P2       | `/work/cloud-infrastructure-management`       | Support term, not a page                   |
| 11  | Kubernetes consultant; EKS and GKE troubleshooting | Service-specific            | Mostly learn            | Google's own GKE troubleshooting docs fill the page; a few Fiverr gigs. Little room for a consultant page on "troubleshooting"                                     | High   | P2       | Cloud infra page now; possible own page later | Candidate page, needs owner input          |
| 12  | CI/CD pipeline setup, GitHub Actions consulting    | Service-specific            | Hire cheaply            | Flooded with low-price Fiverr, Upwork and Contra gigs. Commodity framing                                                                                           | Medium | Park     | Cloud infra page (sub-topic)                  | Park as a target                           |
| 13  | Jenkins consulting                                 | Service-specific            | Hire                    | Not searched; owner lists Jenkins in UC-03. Same commodity pattern expected as #12 (Hypothesis)                                                                    | Medium | Park     | Cloud infra page (stack line)                 | Park                                       |
| 14  | CircleCI to GitHub Actions migration               | Problem-led long tail       | Learn                   | GitHub Docs migration guide owns it                                                                                                                                | High   | P2       | Guide in SEO-6 (first-hand angle exists)      | Keep for SEO-6                             |
| 15  | Terraform and Pulumi infrastructure as code        | Service-specific            | Hire through a platform | Marketplaces (Freelancer, Upwork, Contra, Fiverr, YunoJuno)                                                                                                        | High   | Park     | Cloud infra page (sub-topic)                  | Park as a target                           |
| 16  | observability: Prometheus, Grafana, Loki, OTel     | Service-specific            | Learn                   | Not searched as a hiring term; see #17                                                                                                                             | High   | P2       | Cloud infra page                              | Support term                               |
| 17  | Loki or logging costs too high                     | Problem-led long tail       | Learn                   | Grafana's own docs and blog, vendor posts (Last9). No consultants                                                                                                  | High   | P2       | Guide in SEO-6                                | Keep for SEO-6                             |
| 18  | AWS / cloud cost optimization consultant           | High-intent commercial      | Learn, then hire        | AWS's own startup guidance first, then Fiverr gigs and AWS Marketplace listings                                                                                    | Medium | P2       | Cloud infra page (cost section)               | Support term                               |
| 19  | Azure                                              | n/a                         | n/a                     | Not offered on the site (AWS and GCP only)                                                                                                                         | Low    | Park     | none                                          | Drop                                       |

Topics already confirmed by the site's own content, so no owner confirmation is needed: Jenkins,
EKS as well as GKE, Pulumi, SOC 2 Type II and ISO 27001 (all named in the use case files).

## 3. Keyword-to-page map

Each cluster has exactly one target page. No two pages share a primary intent.

| Page                                    | Primary intent (one per page)                           | Supporting terms (used naturally, not stuffed)                                        | Buyer  | Change needed (SEO-3)                                                                                                                     |
| --------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                     | DevOps and SRE consultant for SaaS teams on AWS and GCP | cloud consultant, Kubernetes, CI/CD, observability, security and cost                 | B1, B2 | Title and description lead with the primary intent. Keep the approved H1; the lede and the services heading carry the buyer phrasing (F7) |
| `/work`                                 | DevOps consulting services (hub)                        | use cases, engagement types                                                           | B1, B2 | Title and H1 move from "Use cases" to services language; short intro that routes each buyer to one page (F8)                              |
| `/work/fractional-devops-retainer`      | Fractional DevOps engineer and DevOps retainer          | ongoing DevOps support, senior DevOps without a full-time hire, on-call               | B1     | Title and H1 use "fractional DevOps"; add who it is for, what a month includes, how it ends or hands over                                 |
| `/work/production-database-migrations`  | Production database migration and upgrade consultant    | zero downtime, MySQL to PostgreSQL, major version upgrades, cutover runbook           | B2     | Title names Postgres and MySQL; intro states the outcome (finish in the window, with a tested way back)                                   |
| `/work/security-audit-readiness`        | SOC 2 and ISO 27001 infrastructure readiness            | security questionnaire, AWS and GCP controls, audit evidence                          | B3     | Title and H1 name SOC 2 and ISO 27001; make clear the auditor issues the report and this covers the infrastructure controls               |
| `/work/cloud-infrastructure-management` | AWS and GCP infrastructure management for SaaS          | Kubernetes on GKE and EKS, Terraform and Pulumi, CI/CD, observability, GCP consultant | B1, B2 | Title names AWS and GCP; sections already cover the sub-topics. The GCP credentials belong here                                           |
| `/platform`                             | Proof: how this platform is built (not a search target) | GitOps, signed images, Cloudflare Tunnel                                              | all    | Remove the SLO placeholder (owner decision); link to the use cases it proves                                                              |
| `/contact`                              | Contact (navigational only)                             | free 30-minute call                                                                   | all    | None for search; conversion work in SEO-4                                                                                                 |
| Guides (SEO-6, new)                     | One problem-led cluster each                            | see section 5                                                                         | B4     | New collection, decided in SEO-6                                                                                                          |

**Where a new page is justified, and where not**

- **Not now:** separate pages for CI/CD, Terraform, observability, cost or GCP. Their hiring
  results belong to marketplaces, and the owner's content for them is already on the cloud
  infrastructure page. Splitting it would create thin pages (rule 11).
- **Candidate, later:** a Kubernetes page ("Kubernetes consulting for GKE and EKS"). It is a
  distinct buyer intent, the live cluster on this site is real proof, and the services list
  already has a Kubernetes entry. Build it only if the owner can supply first-hand detail beyond
  what the cloud infrastructure page says (owner question 3). If built, it becomes the pilot for
  the template in SEO-3.
- **The nine home page services stay as home page sections.** They work as a summary that links
  out to the four pages; giving each its own URL would mostly duplicate the use cases.

## 4. Positioning options

The one line that says who this is for and what they get. It feeds the home page title,
description and lede, and the `/work` intro. The approved H1 ("I take care of everything between
code and production.") stays; it is good brand copy, and the search phrasing can sit right below
it.

| Option | Line                                                                                                                                             | Best for  | Trade-off                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------- | ----------------------------------------------------------------- |
| **A**  | DevOps and SRE consultant for SaaS teams on AWS and GCP. I set up, fix and run the infrastructure your product depends on.                       | B1 and B2 | Broadest; closest to today's copy, so the smallest change         |
| B      | Fractional DevOps and SRE for SaaS startups: senior help with Kubernetes, CI/CD, databases and audits, without a full-time hire.                 | B1        | Strong for startups, undersells one-off projects for larger teams |
| C      | An independent DevOps consultant for SaaS teams with high-stakes infrastructure work: migrations, Kubernetes and audit readiness on AWS and GCP. | B2 and B3 | Most specific, risks sounding project-only                        |

**Recommendation: A** for the home page, with B's wording reused as the intro of the fractional
DevOps page, so each page owns its own phrasing. Tested against the profiles: A names the buyer
(SaaS teams), the clouds and the outcome; B1 and B2 both recognize themselves in it.

## 5. Parked and deferred terms, with reasons

| Term                                                        | Reason                                                                                     | Revisit when                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| freelance DevOps engineer, GCP consultant freelance         | Marketplaces own the results; the owner can be found there through profiles, not this site | SEO-5 (off-site profiles), if the owner uses any |
| GitHub Actions or Jenkins CI/CD setup, Terraform consultant | Commodity gig results; competing on that framing lowers perceived value                    | Never as a page; stays a sub-topic               |
| generic "DevOps consultant"                                 | Too broad for a new site; covered by the home page's SaaS framing                          | When Search Console shows impressions for it     |
| Azure                                                       | Not offered                                                                                | If the owner adds it                             |
| city or country terms ("DevOps consultant Pune", "India")   | Doorway risk (rule 11); buyers are mostly remote                                           | Not planned                                      |

**Candidate guides for SEO-6** (problem-led, each with a first-hand angle already in the use case
files; outlines only until the owner supplies detail):

1. MySQL to PostgreSQL with continuous replication: a cutover runbook (UC-01).
2. Major-version database upgrades in production: MariaDB, Cassandra and Redis notes (UC-01).
3. SOC 2 infrastructure evidence on AWS and GCP: what auditors asked for (UC-02).
4. Moving CI from CircleCI to GitHub Actions for speed and cost (UC-03).
5. Cutting logging costs with Loki without losing the signals you need (UC-03, needs the owner's
   real example).

## 6. Answers to the SEO-0 questions (owner, 2026-12-05)

| Q   | Owner answer                                              | Decision and where it lands                                                                                                                                                                                         |
| --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Yes, the four use cases are the work the owner does       | Use cases stay as they are in meaning; SEO-3 re-aims them as service pages per section 3                                                                                                                            |
| Q2  | Remove the SLO placeholder on `/platform` completely      | Approved. Implemented in SEO-2 Part B (first batch of site changes)                                                                                                                                                 |
| Q3  | No Search Console or Bing yet; owner offered to set it up | **Recommended now** (section 7): data only starts from the day the property is verified, and every later phase needs it. Owner action                                                                               |
| Q4  | Email Address Obfuscation was not turned on deliberately  | **Turn it off**, even with Calendly: the email shown on every page still breaks (see below). Owner action (section 7)                                                                                               |
| Q5  | Owner accepts the recommendation                          | **Keep the current Cloudflare policy**: search crawlers allowed, AI training crawlers blocked, AI search agents (ChatGPT search, Perplexity) allowed because they are not listed. No change; SEO-2 only confirms it |
| Q6  | Owner accepts; later                                      | **Recommended, low priority**: require the `web` check on `main` before the final SEO PR is merged, so a broken build cannot deploy. A two-minute GitHub setting; owner action, any time before the final merge     |
| Q7  | LinkedIn: `https://linkedin.com/in/nupur-shaha`           | Approved. Added to `site.config.ts` in SEO-2 Part B as `https://www.linkedin.com/in/nupur-shaha` (the canonical form LinkedIn uses); it feeds `sameAs` in the JSON-LD and the footer link                           |

Owner direction recorded for the rest of the program (revised by the owner, 2026-12-05): focus
on what grows qualified discovery and inquiries, and **also do every on-site improvement within
our control** without waiting for evidence that it helps. So `llms.txt`, IndexNow and FAQ markup
are in scope:

- **FAQ markup** (`FAQPage` JSON-LD from `faq.yaml`): SEO-2. Google no longer shows FAQ rich
  results for most sites, but the markup is valid and makes the answers easy for AI answer systems
  to read. Only once the owner has approved the FAQ wording (the file marks the answers as drafts).
- **`llms.txt`**: SEO-2. A plain Markdown file at `/llms.txt` built from `site.config.ts` and the
  content files (who, what, which pages). No standard body has adopted it; cheap and harmless.
- **IndexNow**: SEO-5. A key file served by the site and a ping from the deploy workflow after each
  release, telling Bing and others which URLs changed. Free, no script on the page; it needs a small
  workflow change, reviewed then.

**Booking with Calendly (owner, 2026-12-05):** the owner will set up Calendly. Its URL goes in
`site.contact.bookingUrl`, and every "Book a call" button then links to Calendly instead of email.
Use a plain link, not the Calendly embed: the embed is a third-party script that needs a CSP
change and slows the page. Email obfuscation should still be turned off: the copy-email button and
the email address on every page's contact band and on `/contact` stay, and Cloudflare still turns
them into "[email protected]" text and a Cloudflare link.

## 7. Owner instructions (do these now; they do not depend on the code)

**A. Turn off Cloudflare Email Address Obfuscation (Q4)**

1. Cloudflare dashboard, open the `nupurshahalabs.work` zone.
2. Find **Email Address Obfuscation** (it is under Scrape Shield; the menu location has moved
   between dashboard versions, so use the dashboard search if it is not where expected).
3. Switch it off. Then open the live site, hover the "Book a free 30-minute call" button, and
   check that it shows a `mailto:` address, not `/cdn-cgi/l/email-protection`.

Source: https://developers.cloudflare.com/waf/tools/scrape-shield/email-address-obfuscation/

**B. Set up Google Search Console (Q3)**

1. Go to https://search.google.com/search-console and add a **Domain** property for
   `nupurshahalabs.work` (covers `www`, the apex and both protocols).
2. Google shows a TXT record. In Cloudflare DNS, add it as a TXT record on the apex, then press
   Verify in Search Console (it can take a few minutes).
3. Under Sitemaps, submit `https://nupurshahalabs.work/sitemap-index.xml`.
4. Wait to request indexing of individual pages until SEO-2 has fixed the canonicals (F1), so
   Google does not pick up the `.html` URLs as the main versions.

**C. Bing Webmaster Tools (optional, two minutes after B)**

Sign in at https://www.bing.com/webmasters and choose **Import from Google Search Console**. It
copies the verified site and its sitemap.

**Status 2026-12-05:** A, B and C done by the owner. Checked: no obfuscated email on the live
pages, and the Google verification TXT record is on the apex. Sitemap submission and Bing are
the owner's report.

## 8. Owner decisions and inputs needed

1. Approve the keyword-to-page map in section 3 (four use case pages as the service pages, `/work`
   as the services hub, no new service pages for now). Yes or changes.
2. Pick the positioning line: A (recommended), B or C, or edit one.
3. Kubernetes page: do you want it later, and can you give two or three first-hand examples
   (an upgrade, an incident, a cluster you set up) to fill it? Yes with examples, or no.
4. Who do you most want to hire you first: startups for a retainer (B1), or teams with a single
   project like a migration or an audit (B2, B3)? This decides which page gets work first in SEO-3.
5. Will you do the Cloudflare and Search Console steps in section 7 before the next session?

## 9. Searches run (2026-12-05, WebSearch, US)

| Query                                                  | What ranked                                                                    |
| ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| fractional DevOps engineer for startups                | Go Fractional, consultancy pages and blog posts, Fiverr, Upwork, CircleCI blog |
| DevOps consultant for SaaS startups                    | Clutch profiles, boutique SaaS DevOps pages, Fiverr, Upwork, Contra            |
| freelance DevOps engineer hire                         | Freelancer, Toptal, Upwork, MentorCruise, Contra, Arc                          |
| Kubernetes consultant GKE EKS troubleshooting          | Google Cloud GKE troubleshooting docs, Fiverr gigs                             |
| PostgreSQL zero downtime migration consultant          | DEV articles, freeCodeCamp, company engineering blogs, Postgres.ai, Fiverr     |
| SOC 2 infrastructure readiness DevOps consultant AWS   | AWS Marketplace consulting listings, Upwork, Fiverr, freeCodeCamp guide        |
| GCP cloud consultant freelance                         | Fiverr, Freelancer, MentorCruise, YunoJuno, Malt                               |
| Loki logging costs too high reduce                     | Grafana docs and blog, Last9, one company blog                                 |
| GitHub Actions CI/CD consultant setup                  | Fiverr, Upwork, Contra gigs, AWS Marketplace, GitHub resources                 |
| MySQL to PostgreSQL migration service minimal downtime | Google DMS, AWS DMS, Percona, Bytebase, Estuary, one company write-up          |
| AWS cost optimization consultant for startups          | AWS startup guidance, Fiverr gigs, AWS Marketplace                             |
| DevOps retainer monthly support startup                | Vendor pricing posts, Fiverr, Contra, Clutch packages                          |
| Terraform consultant freelance infrastructure as code  | Freelancer, Upwork, Contra, Fiverr, Toptal, YunoJuno                           |
| migrate CircleCI to GitHub Actions                     | GitHub Docs migration guide (many versions)                                    |

Results vary by location, time and personalization; these are single observations (**Observed**),
useful for page type and intent, not for ranking position.

## Checks run

| Command                                  | Result                                   |
| ---------------------------------------- | ---------------------------------------- |
| WebSearch, 14 queries (section 9)        | Results summarized above                 |
| Read `site.config.ts` and `src/content/` | Facts in sections 2 and 3 come from here |
| `prettier --check` on the SEO docs       | See the commit                           |

No site code or content changed in this phase.
