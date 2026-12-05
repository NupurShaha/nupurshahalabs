# SEO-3 On-page SEO and content quality: Part A findings

Date: 2026-12-05. Branch: `seo/program` (after SEO-2 Part B, 1f2e151). Nothing on the site was
changed in this part. Inputs: the keyword-to-page map and positioning A approved in SEO-1
(`01-keyword-strategy.md` section 3 and 4).

## Summary

I built the site, read every indexable page in `dist/` (title, description, headings, body words,
internal links) and the content files behind them, and compared each page with its SEO-1 target.
The pages are honest and specific, but the search-facing layer does not yet say what the buyer
searches: the home page title ignores its own content field and never says "SaaS", "AWS" or
"GCP"; `/work` is titled "Use cases"; and five of six meta descriptions run past the point where
results cut them. The fractional DevOps page, the main page for the retainer buyer, is the
thinnest (263 words). Internal links run only from hubs down: no use case links to another, the
service cards never link to a use case, and `/platform` links to nothing. The two Google Cloud
certifications appear only in JSON-LD and `llms.txt`, never on a page a person reads.

I recommend one schema change (optional SEO title and description fields), new titles,
descriptions and ledes for the six pages, a fuller fractional DevOps page drafted only from facts
already on the site, clearer scope on the audit page, and three small internal-link additions.
Two SEO-1 questions are still open and decide the order of work (questions 1 and 2).

## Findings

Scores follow SEO-PROGRAM.md section 7. Word counts are the visible text inside `<main>`, from a
scratch parser over `dist/**/*.html` after `npm run build`.

| #   | Finding                                                                                                                                                                                                                                                                                                                                   | Evidence (how verified)                                                         | Status                                    | Impact | Confidence | Effort | Risk |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------- | ------ | ---------- | ------ | ---- |
| O1  | Home `<title>` is "Nupur Shaha \| DevOps and Site Reliability Engineering Consultant" (64 chars). It is built in `Base.astro` from `site.name` and `site.jobTitle`; the `title` field in `content/pages/home.md` is never used. It names neither the buyer (SaaS) nor the clouds, which positioning A puts first                          | `dist/index.html`; `layouts/Base.astro:34`; `pages/index.astro` passes no title | Verified                                  | 3      | 3          | 1      | low  |
| O2  | `/work` has title and H1 "Use cases". SEO-1 made it the services hub; the page has no words a buyer would search for and no routing intro. The home section heading ("Use cases") and link ("All use cases") match it                                                                                                                     | `dist/work.html`; `content/pages/work.md`                                       | Verified                                  | 3      | 3          | 1      | low  |
| O3  | Use case titles and H1s miss their SEO-1 terms: "Infrastructure security and audit readiness" (target names SOC 2 and ISO 27001), "Production database migrations and operations" (target names PostgreSQL and MySQL), "End-to-end cloud infrastructure management" (target names AWS and GCP). The fractional page already matches       | `dist/work/*.html`; SEO-1 map                                                   | Verified                                  | 3      | 3          | 1      | low  |
| O4  | Meta descriptions: home 171, `/work` 189, use cases 153 to 190 characters. Results cut snippets to the device width, so the end of five of six is lost (often the most specific part). Each use case description is its `summary`, which is also the lede and the card text, so it cannot be shortened without changing those too         | Parsed `dist/`; `[slug].astro` passes `summary` as `description`                | Verified (lengths); cut is Observed       | 2      | 2          | 1      | low  |
| O5  | The fractional DevOps page (the B1 retainer page) has 263 words: "when teams bring me in", five engagement steps and one line about hours. It does not say what a month includes, how on-call works, or how an engagement ends, though the site already states those facts in the managed DevOps card and the retainer panel              | `dist/work/fractional-devops-retainer.html`; `services/managed-devops.md`       | Verified                                  | 3      | 3          | 2      | low  |
| O6  | The audit page promises controls "built to pass audits" and never says who issues the report. A skeptical buyer knows a consultant cannot guarantee a pass; SEO-1 asked to make clear the auditor issues the report and this covers the infrastructure controls                                                                           | `case-studies/security-audit-readiness.md` summary                              | Verified                                  | 2      | 3          | 1      | low  |
| O7  | The Google Cloud Professional Cloud Architect and Associate Cloud Engineer credentials are in `site.credentials` but render on no page; only JSON-LD and `llms.txt` carry them. They are the strongest third-party proof for the cloud infrastructure page                                                                                | `grep credentials` in `components/`, `pages/`: only `llms.txt.ts`               | Verified                                  | 2      | 3          | 1      | low  |
| O8  | No lateral internal links: no use case links to another use case, the nine service cards link only to home anchors, `/platform` or `/contact`, never to the matching use case page, and `/platform` links to nothing beyond nav and footer. Its `nextStep` string ("Want a platform like this for your team?") and `work.md`'s are unused | Link lists from `dist/`; `grep nextStep` finds no reader                        | Verified                                  | 2      | 2          | 2      | low  |
| O9  | The services lede says "Nine services, each one already proven somewhere on this page." Platform engineering links to `/contact` and managed DevOps to the retainer panel, so for those two it is not true                                                                                                                                | `content/pages/home.md`; `services/*.md` proof links                            | Verified                                  | 1      | 3          | 1      | low  |
| O10 | The home services list has no database card, while database migrations are the first use case and a P1 target. Buyers who scan the cards see no sign of database work until the use case list further down                                                                                                                                | `services/*.md` (nine cards)                                                    | Verified                                  | 2      | 2          | 3      | med  |
| O11 | The cloud infrastructure page (548 words) is lists only: nine headings of bullet points with no worked example. It reads as a capability list, not first-hand experience. A short example, with `[[METRIC: ...]]` where a number is missing, would carry it                                                                               | `case-studies/cloud-infrastructure-management.md`                               | Verified (structure); value is Hypothesis | 2      | 2          | 2      | low  |
| O12 | `/platform` still has the heading "Resource budget (planned)" on the live site. "Planned" reads like a draft, as the removed badge did                                                                                                                                                                                                    | `content/pages/platform.md`                                                     | Verified                                  | 1      | 2          | 1      | low  |

Checked with no issue: every page has one H1 and a logical H2 and H3 outline (the home page H2s
are the build story chapters, which is right for that page); the home H1 is the approved brand
line and stays; `/contact` and `/404` need no search changes; there are no `<img>` elements, the
share images have `og:image:alt` (SEO-2 B4), and the story drawing has a text label
(`stageLabel`); the use case "UC" codes are short and match display order; card links on `/work`
have descriptive anchor text (the title), and the home accordion's "Read the use case: <title>"
anchors are descriptive too; no copy is stuffed or duplicated across pages.

## Proposed changes (need approval)

Copy below is a draft. In Part B it goes into the content files only, through the `humanizer`
skill, and every line is shown to you before and after. All facts come from `site.config.ts` or
the existing content files; nothing new is claimed.

### Structure (small, one concern each)

| #   | Change                                                                                                                                                                                                                                                                                | Files                                                                          | Why    | Design or function impact                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------ | -------------------------------------------------------------------------- |
| C1  | Optional `seoTitle` and `description` fields on case studies. `<title>` and meta description use them when set; H1, lede, cards, breadcrumbs and share images keep `title` and `summary`                                                                                              | `content.config.ts`, `pages/work/[slug].astro`                                 | O3, O4 | None visible                                                               |
| C2  | The home page passes its `home.md` `title` to the layout, so the home `<title>` comes from content like every other page                                                                                                                                                              | `pages/index.astro`, `content/pages/home.md`                                   | O1     | None visible (tab title changes)                                           |
| C3  | Show `site.credentials` (the two Google Cloud certifications) on the cloud infrastructure page, in the facts row, when the case study sets `showCredentials: true`. Label text from `work.md` strings                                                                                 | `content.config.ts`, `pages/work/[slug].astro`, `content/pages/work.md`, UC-03 | O7     | One more cell in the facts row on one page, in the existing style          |
| C4  | Related use cases: optional `related` list (slugs) on each case study, shown as one or two plain links above the contact band. Pairs: fractional with cloud infra; database with fractional; security with cloud infra; cloud infra with security                                     | `content.config.ts`, `pages/work/[slug].astro`, case study files, `work.md`    | O8     | A short "Related" line on each use case page, existing link style          |
| C5  | Service cards link to their use case: optional `useCase` slug on a service, shown as a second small link next to the proof link. Kubernetes, CI/CD, IaC, observability, cloud setup, cost and platform engineering to cloud infra; managed DevOps to fractional; security to security | `content.config.ts`, `components/ServiceStack.astro`, `services/*.md`          | O8     | One more small link per card. I check it against DESIGN.md before building |
| C6  | `/platform` ends with its existing `nextStep` line and links to the two use cases it proves (cloud infra, security)                                                                                                                                                                   | `pages/platform.astro`, `content/pages/platform.md`                            | O8     | One line and two links above the contact band                              |

### Copy (titles, descriptions, ledes)

| #   | Page             | Field                      | Now                                                                                                                          | Proposed                                                                                                                                                                                                                                                                                         |
| --- | ---------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T1  | `/`              | title (63)                 | Nupur Shaha \| DevOps and Site Reliability Engineering Consultant                                                            | DevOps and SRE Consultant for SaaS on AWS and GCP \| Nupur Shaha                                                                                                                                                                                                                                 |
| T2  | `/`              | description (122)          | 171 chars, starts "I build and run the cloud..."                                                                             | DevOps and SRE consultant for SaaS teams on AWS and GCP. I set up, fix and run the infrastructure your product depends on.                                                                                                                                                                       |
| T3  | `/`              | lede                       | DevOps, SRE and cloud consulting for SaaS teams on AWS and GCP, from someone who has run enterprise production for 6+ years. | Keep. It already carries positioning A under the approved H1                                                                                                                                                                                                                                     |
| T4  | `/`              | services heading, lede     | What I can do for your team / Nine services, each one already proven somewhere on this page.                                 | DevOps and SRE services for your team / Nine services. Most of them are at work on the platform above. (O9)                                                                                                                                                                                      |
| T5  | `/work`          | title (55)                 | Use cases \| Nupur Shaha                                                                                                     | DevOps Consulting Services for SaaS Teams \| Nupur Shaha                                                                                                                                                                                                                                         |
| T6  | `/work`          | H1, lede                   | Use cases / The work clients most often bring me in for...                                                                   | H1 "Consulting services". Lede: "Four kinds of work teams bring me in for. Start with the one closest to where you are: ongoing help without a full-time hire, a production database migration, an audit deadline, or a whole cloud platform to set up or take over. Client names stay private." |
| T7  | `/work`          | description (155)          | 189 chars                                                                                                                    | DevOps consulting for SaaS teams on AWS and GCP: fractional DevOps, production database migrations, SOC 2 and ISO 27001 readiness, and cloud infrastructure.                                                                                                                                     |
| T8  | `/` work section | heading, link              | Use cases / All use cases                                                                                                    | Consulting services / All services (matches T6)                                                                                                                                                                                                                                                  |
| T9  | fractional       | seoTitle (61)              | Fractional DevOps and retainer consulting \| Nupur Shaha                                                                     | Fractional DevOps Engineer and Retainer Support \| Nupur Shaha                                                                                                                                                                                                                                   |
| T10 | fractional       | description (150)          | 153 chars                                                                                                                    | Fractional DevOps and SRE for SaaS startups: senior help with Kubernetes, CI/CD, databases and audits on a monthly retainer, without a full-time hire.                                                                                                                                           |
| T11 | fractional       | summary (lede)             | Senior DevOps and SRE support without a full-time hire...                                                                    | Fractional DevOps and SRE for SaaS startups: senior help with Kubernetes, CI/CD, databases and audits, without a full-time hire. A monthly retainer or a scoped engagement, with agreed hours and regular updates. (positioning B wording, as SEO-1 recommended)                                 |
| T12 | database         | title (H1), seoTitle       | Production database migrations and operations                                                                                | H1 "Production database migrations and upgrades". seoTitle "PostgreSQL and MySQL Production Migrations \| Nupur Shaha" (56)                                                                                                                                                                      |
| T13 | database         | description (159)          | 186 chars                                                                                                                    | Production database migrations and major upgrades for PostgreSQL, MySQL, MariaDB, MongoDB and Redis, with validated data and a rollback path tested in advance.                                                                                                                                  |
| T14 | security         | title (H1), seoTitle       | Infrastructure security and audit readiness                                                                                  | H1 "SOC 2 and ISO 27001 infrastructure readiness". seoTitle "SOC 2 and ISO 27001 Infrastructure Readiness \| Nupur Shaha" (58)                                                                                                                                                                   |
| T15 | security         | description (149), summary | ...built to pass audits.                                                                                                     | Description: "Infrastructure controls and audit evidence for SOC 2 Type II and ISO 27001 on AWS and GCP: access, network, logging, encryption, secrets and backups." Summary ends "...built to hold up in an audit." (O6)                                                                        |
| T16 | cloud infra      | title (H1), seoTitle       | End-to-end cloud infrastructure management                                                                                   | H1 "AWS and GCP cloud infrastructure management". seoTitle "AWS and GCP Infrastructure Management for SaaS \| Nupur Shaha" (60)                                                                                                                                                                  |
| T17 | cloud infra      | description (154)          | 180 chars                                                                                                                    | Design, build and day-to-day running of AWS and GCP infrastructure for SaaS teams: Kubernetes on GKE and EKS, Terraform, CI/CD, observability and on-call.                                                                                                                                       |

Titles use title case only in `<title>`; H1s keep the site's sentence case. Share images and
breadcrumbs follow the H1 (`title` field), so they change with T12, T14 and T16.

### Body copy

| #   | Page        | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Why |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- |
| W1  | fractional  | Three new sections from facts already on the site. **What a month can include:** incident response, monthly upgrades and patching, cost reviews, and the infrastructure backlog nobody has time for (managed DevOps card, retainer panel). **On-call and time zones:** IST with US hours for calls, handovers and on-call; a short write-up after every incident (FAQ, managed DevOps card). **How it ends:** documentation as I go and a proper handover, with runbooks your team can repeat without me (stack list, Kubernetes card, project panel). Your answers to question 4 can add terms and response times | O5  |
| W2  | security    | A short "What this is and is not" paragraph: "I do not issue SOC 2 reports or ISO 27001 certificates. An independent auditor or certification body does. I put the infrastructure controls in place and collect the evidence they test." Question 5 checks whether to add how you work with a compliance tool or consultant                                                                                                                                                                                                                                                                                        | O6  |
| W3  | cloud infra | One short worked example in "When teams bring me in", only from details you supply (question 6), with `[[METRIC: ...]]` for any number you cannot share yet. Placeholders never render: if no example is supplied, nothing is added                                                                                                                                                                                                                                                                                                                                                                                | O11 |
| W4  | `/platform` | Rename "Resource budget (planned)" to "Resource budget", if the table now reflects what runs (question 7)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | O12 |

Order: C1 and C2 with T1 to T17 first (largest effect, no design change), then W1 and W2, then
C3, C4 and C6, then C5 after a design check, then W3 and W4 when the inputs arrive.

## Not recommended, and why

- **Changing the home H1** to a keyword phrase: it is the approved brand line; the lede and title
  carry the search phrasing (SEO-1 section 4).
- **Renaming the nav item "Work" to "Services"**: the nav already has "Services" pointing to the
  home cards, and two "Services" items would confuse people. Revisit only if you want the nav
  changed (question 3).
- **A database service card now (O10)**: a tenth card needs a new animated drawing, which is
  design work under DESIGN.md. The use case list on the home page already links to the database
  page, and C5 plus T6 make the route clearer. Revisit in SEO-4 if the owner wants it.
- **New service pages (Kubernetes, CI/CD, Terraform, cost)**: parked or pending in SEO-1; a
  Kubernetes page waits for question 1.
- **Removing the "UC" codes**: they are short, honest labels and match the page order.
- **Repeating keywords in H2s** of the use case pages ("When teams bring me in" stays): the H2s
  read naturally and the page topic is already clear from the title, H1 and lede.
- **Hard-coding the credentials into the cloud infra Markdown**: `site.config.ts` is the source of
  truth (C3 reads it instead).

## Owner decisions and inputs needed

1. Kubernetes page (open since SEO-1): do you want it, with two or three first-hand examples (an
   upgrade, an incident, a cluster you set up)? Yes with examples, or no.
2. Which buyer first (open since SEO-1): startups on a retainer (B1) or single projects like a
   migration or an audit (B2, B3)? It sets the order of the use cases on `/work` and the home page.
3. Approve C1 to C6, T1 to T17 and W1, W2 as drafted? (Yes, or name the ones to change or drop.)
4. For the fractional page: is there a minimum term, a notice period, or an incident response time
   you are happy to state? (Give the wording, or "leave it out".)
5. On audit work: do you usually work alongside a compliance tool (Vanta, Drata and similar) or a
   compliance consultant? (Yes or no; W2 mentions it only if yes.)
6. One cloud infrastructure example you can share without naming the client: the situation, what
   you did, and the result (a number, or "no number"). Or "skip".
7. `/platform` resource budget: does the table now match what runs, so "(planned)" can go? (Yes or
   keep.)

## Checks run (Part A)

| Command                                                                                                           | Result                                                                                   |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `npm run build` (apps/web)                                                                                        | Passed: 9 pages built                                                                    |
| Scratch HTML parser over `dist/**/*.html` (Python, `-I`)                                                          | Titles, descriptions and lengths, H1 to H4 outline, `<main>` word counts, internal links |
| `grep` for `credentials`, `nextStep`, `contextLabel` in `src/`                                                    | Credentials only in `llms.txt.ts` and `structured-data.ts`; the two strings unused       |
| Read every file in `content/pages`, `case-studies`, `services`, `faq.yaml`, `ways-to-work.yaml`, `site.config.ts` | Facts used in the drafts above                                                           |
| WebSearch, Google Search Central (2 queries)                                                                      | Sources below                                                                            |

No site code or content changed in this part.

## Sources (read 2026-12-05)

- Google, influencing title links (descriptive, concise titles; avoid "Home" and repeated
  boilerplate; site name with a delimiter): https://developers.google.com/search/docs/appearance/title-link
- Google, meta descriptions and snippets (unique per page, a summary rather than keywords;
  truncated to the device width): https://developers.google.com/search/docs/appearance/snippet
- Google, creating helpful, reliable, people-first content (first-hand expertise, clear focus):
  https://developers.google.com/search/docs/fundamentals/creating-helpful-content

---

## SEO-3 On-page: Part B results

Date: 2026-12-05. The owner approved every proposed change in chat ("everything looks fine, go
ahead"). Questions 1, 2 and 4 to 7 were not answered, so the items that depend on them were left
out as planned: no Kubernetes page, use case order unchanged, no retainer terms in W1, no
compliance tool mention in W2, W3 (cloud infra example) and W4 (`/platform` "planned") not done.
Copy went through the `humanizer` checklist before it went in.

### What changed

| Item      | Files                                                                | Change                                                                                                                                                                                                                                                   |
| --------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1        | `content.config.ts`, `pages/work/[slug].astro`                       | Optional `seoTitle` and `description` on case studies feed `<title>` and the meta description; H1, cards, breadcrumbs and share images keep `title`                                                                                                      |
| C2        | `pages/index.astro`, `layouts/Base.astro` (comment), `pages/home.md` | Home `<title>` now comes from `home.md`                                                                                                                                                                                                                  |
| C3        | schema, `[slug].astro`, `work.md`, UC-03                             | `showCredentials: true` on the cloud infra page shows `site.credentials` in a fourth facts cell, labeled "Credentials" (the list includes "6+ years running production", so not "Certifications"). Stacks to one column under 900px like the other cells |
| C4        | schema, `[slug].astro`, `work.md`, four case studies                 | `related` slugs render a "Related services" line before the contact band. Unknown slugs fail the build                                                                                                                                                   |
| C5        | schema, `components/ServiceStack.astro`, nine service files          | `useCase` on each service adds a second, quieter link "Read the use case" (with the page title for screen readers) under the proof link. Unknown slugs fail the build                                                                                    |
| C6        | `pages/platform.astro`, `platform.md` (comment)                      | The unused `nextStep` line now shows above the contact band, with links to the use cases whose proof link is `/platform` (cloud infra, security)                                                                                                         |
| T1 to T17 | `home.md`, `work.md`, four case studies                              | Titles, descriptions, H1s and ledes as in the Copy table above. Final lengths: titles 55 to 63, descriptions 122 to 159 characters                                                                                                                       |
| T8        | `home.md`, `work.md`                                                 | "Use cases" became "Consulting services"; "All use cases" became "All services" (home link and the back link on use case pages)                                                                                                                          |
| W1        | `fractional-devops-retainer.md`                                      | New sections "What a month can include", "On-call and time zones", "How it ends", built from facts on the managed DevOps card, the retainer panel and the FAQ. The duplicate IST line was folded into the on-call section                                |
| W2        | `security-audit-readiness.md`                                        | New "What this covers" section: the auditor issues the SOC 2 report and a certification body the ISO 27001 certificate; this work is the infrastructure controls and evidence. Summary now says "built to hold up in an audit"                           |

### Owner answers and follow-up (2026-12-05)

| Q   | Owner answer                                                        | Result                                                              |
| --- | ------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 1   | No Kubernetes page                                                  | Closed. Kubernetes stays a section of the cloud infrastructure page |
| 2   | Current use case order is fine                                      | No change                                                           |
| 4   | Retainer terms as already written                                   | No change to W1                                                     |
| 5   | Has used Vanta, but not a regular way of working; do not mention it | W2 stays as committed, no tool named                                |
| 6   | Not given                                                           | W3 dropped                                                          |
| 7   | Remove "(planned)"                                                  | W4 done: the `/platform` heading is now "Resource budget"           |

SEO-3 is closed.

### Checks run (Part B)

| Command                                                                     | Result                                                                                                                                 |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run ci` (apps/web)                                                     | Passed: lint, Prettier, `astro check` 0 errors 0 warnings, build 9 pages                                                               |
| Scratch parser over `dist/**/*.html`                                        | Titles, descriptions and H1s as intended; every JSON-LD block parses; no broken internal links; no `[[` placeholders                   |
| `grep` links in `dist/platform.html`, `dist/work/*.html`, `dist/index.html` | Related and platform links point to the right pages; 9 service card use case links                                                     |
| Preview (`astro preview`, port 4341), desktop and 375px                     | Facts row with credentials, related line and card links render in the existing style; no horizontal scroll at 375px; no console errors |

Not checked here: the live site (waits for the final SEO merge). After it is live, request
indexing in Search Console for `/`, `/work` and the four use case pages, since their titles
changed.
