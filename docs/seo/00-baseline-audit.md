# SEO-0 Discovery and baseline audit: Part A findings

Date: 2026-12-05. Branch: `seo/program`, cut from `main` at 21a9c2c (PR #11 merged, deploy
`sha-0459a14332cf`). Nothing on the site was changed in this phase.

Sensitive details (host-level findings for the live system) are in `docs/private/seo/` and are
referred to here only by number.

## Summary

The site is a static Astro build served by nginx behind Cloudflare. Crawlers receive complete
HTML for every page: all copy, headings, links and JSON-LD are in the raw response, with
JavaScript only adding motion and live data. The foundation is sound (unique titles, sitemap,
robots, Open Graph, per-page OG images, structured data, strict CSP, no third-party trackers).

Three problems matter most:

1. **Every canonical and `og:url` points to a `.html` URL** (for example
   `https://nupurshahalabs.work/work.html`, and `/index.html` for the home page), while the
   sitemap, the navigation and the 301 rules all use clean URLs. Both forms return 200, so the
   site tells search engines that the clean URLs it links to are duplicates of `.html` URLs
   nobody links to. This is the top technical fix for SEO-2.
2. **Cloudflare Email Address Obfuscation rewrites every `mailto:` link on the live site**,
   including the primary "Book a free 30-minute call" button, into
   `/cdn-cgi/l/email-protection#...` links and shows "[email protected]" as text. It works only
   after a Cloudflare script runs. This affects conversion (SEO-4) more than ranking.
3. **The nine services have no URLs.** They exist only as home page sections, so there is no page
   that can rank for a specific service. The four `/work` use cases are the only service-style
   pages. Whether and how to fix this is decided by the SEO-1 page map, not here.

Also found: a `[[FILL: ...]]` placeholder renders publicly on `/platform`, mobile visitors have no
navigation menu, and two host-consolidation issues listed in the private notes.

## 1. Stack and rendering

| Item           | Finding                                                                                                                                                                                                                                                                 | Status                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Framework      | Astro `^7.4.14`, `output` static, `build.format: "file"`, `trailingSlash: "never"`, `@astrojs/sitemap ^3.7.7`                                                                                                                                                           | Verified (read `astro.config.ts`, `package.json`)                            |
| Rendering      | Fully static. All copy, headings, links and JSON-LD are in the built HTML. Scripts are ES modules from `/_astro/` that add motion, the live console and the clock                                                                                                       | Verified (built `dist/`, parsed every HTML file)                             |
| Pages built    | 9 HTML pages, 8 OG PNGs (1200x630), `robots.txt`, `sitemap-index.xml`, `sitemap-0.xml`, `favicon.svg`                                                                                                                                                                   | Verified (`npm run build`)                                                   |
| Fonts          | Self-hosted woff2 (Hanken Grotesk, JetBrains Mono, Latin subset), `display: swap`, 400 and 700 preloaded                                                                                                                                                                | Verified                                                                     |
| Serving        | nginx unprivileged on 8080. `try_files $uri $uri.html $uri/index.html`, trailing slash 301 to slashless, custom 404 with a real 404 status, gzip, HTML `no-cache`, `/_astro/` one-year immutable, images and XML one hour                                               | Verified (read `nginx/default.conf`, curl live)                              |
| Headers        | Strict CSP (`script-src 'self' https://challenges.cloudflare.com`), nosniff, `X-Frame-Options: DENY`, COOP, CORP, Referrer-Policy, Permissions-Policy. HSTS at the Cloudflare edge. No `X-Robots-Tag`                                                                   | Verified (curl -sI live)                                                     |
| Delivery       | `web.yml` runs on every branch push that touches `apps/web/**`: lint, format check, `astro check`, build, arm64 image, Trivy, then on `main` publish, sign, SBOM and a digest commit; Argo CD deploys. `main` has **no branch protection**, so CI does not gate a merge | Verified (read workflow, `gh api .../branches/main/protection` returned 404) |
| Analytics      | None in the built HTML or in the network panel (preview at 375px and desktop: only same-origin requests). No Search Console or Bing verification meta tags                                                                                                              | Verified (preview network panel, HTML parse)                                 |
| Edge additions | On the live site Cloudflare injects `email-decode.min.js` and rewrites mailto links (finding F2). An earlier session saw a Cloudflare RUM beacon console error; no beacon is in today's live HTML                                                                       | Verified (live HTML diff against `dist/`)                                    |

## 2. Route inventory

Word counts are visible text including the header, footer and contact band (about 60 words of
boilerplate, the size of the 404 page). Links in counts pages that link to the route in body or
footer; the header nav links to `/`, `/work`, `/contact` and home anchors on every page.

| URL                                     | Template                  | Content source                                    | Indexable                  | Canonical (as built)     | Title (chars)                                                          | Desc chars | H1                                                     | Sitemap | Words | Links in                           | Links out (body)                              |
| --------------------------------------- | ------------------------- | ------------------------------------------------- | -------------------------- | ------------------------ | ---------------------------------------------------------------------- | ---------- | ------------------------------------------------------ | ------- | ----- | ---------------------------------- | --------------------------------------------- |
| `/`                                     | `pages/index.astro`       | `pages/home.md`, services, faq, chapters, ...     | yes                        | `/index.html` (wrong)    | Nupur Shaha \| DevOps and Site Reliability Engineering Consultant (64) | 171        | I take care of everything between code and production. | yes     | 2098  | all pages (logo)                   | 4 use cases, `/work`, `/platform`, `/contact` |
| `/work`                                 | `pages/work/index.astro`  | `pages/work.md`, case-studies                     | yes                        | `/work.html` (wrong)     | Use cases \| Nupur Shaha (23)                                          | 189        | Use cases                                              | yes     | 265   | all pages (nav, footer)            | 4 use cases                                   |
| `/work/production-database-migrations`  | `pages/work/[slug].astro` | `case-studies/production-database-migrations.md`  | yes                        | `.html` (wrong)          | Production database migrations and operations \| Nupur Shaha (59)      | 186        | same as title                                          | yes     | 388   | `/`, `/work`                       | `/work`, `/contact`                           |
| `/work/security-audit-readiness`        | same                      | `case-studies/security-audit-readiness.md`        | yes                        | `.html` (wrong)          | Infrastructure security and audit readiness \| Nupur Shaha (57)        | 190        | same as title                                          | yes     | 427   | `/`, `/work`                       | `/work`, `/contact`                           |
| `/work/cloud-infrastructure-management` | same                      | `case-studies/cloud-infrastructure-management.md` | yes                        | `.html` (wrong)          | End-to-end cloud infrastructure management \| Nupur Shaha (56)         | 180        | same as title                                          | yes     | 589   | `/`, `/work`                       | `/work`, `/contact`                           |
| `/work/fractional-devops-retainer`      | same                      | `case-studies/fractional-devops-retainer.md`      | yes                        | `.html` (wrong)          | Fractional DevOps and retainer consulting \| Nupur Shaha (55)          | 153        | same as title                                          | yes     | 305   | `/`, `/work`                       | `/work`, `/contact`                           |
| `/platform`                             | `pages/platform.astro`    | `pages/platform.md`                               | yes                        | `/platform.html` (wrong) | How this site is built and run \| Nupur Shaha (44)                     | 116        | How this site is built and run.                        | yes     | 534   | all pages (footer), 1 service card | none beyond nav                               |
| `/contact`                              | `pages/contact.astro`     | `pages/contact.md`                                | yes                        | `/contact.html` (wrong)  | Contact \| Nupur Shaha (21)                                            | 75         | Tell me what keeps breaking.                           | yes     | 153   | all pages (nav), use cases         | mailto only                                   |
| `/404` (any unknown path)               | `pages/404.astro`         | `pages/not-found.md`                              | no (`noindex`, status 404) | `/404.html`              | Page not found \| Nupur Shaha (28)                                     | 25         | Nothing is deployed at this path.                      | no      | 62    | n/a                                | nav                                           |

Other served paths: `/robots.txt`, `/sitemap-index.xml`, `/sitemap-0.xml`, `/og/<key>.png` (8),
`/favicon.svg`, `/snapshot.json`, `/healthz`.

### Home page outline (H1 to H3)

H1 "I take care of everything between code and production." Then H2s: the build story (8 H2s:
"This is the platform this website runs on." through "And it's running right now."), "Look inside
the running platform." (7 H3 console panels), "What I can do for your team" (9 H3 services),
"Ways to work together" (3 H3: Audit, Project, Retainer), "Use cases" (4 H3), "Questions clients
ask", "Tell me what keeps breaking." The service and buyer language appears in the lede, the
title and the services section, not in the H1 or the first H2s.

## 3. SEO implementation inventory

| Area                 | What exists                                                                                                                                                                                                      | Where                                         | What is missing or wrong                                                                                                                                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Titles, descriptions | Per page via `Base.astro` props, copy from content files. Home title built from `site.name` + `site.jobTitle`                                                                                                    | `layouts/Base.astro`                          | `pages/home.md` has a `title` field that is never used. Several descriptions run past about 160 characters (Observed: Google often truncates there, not a rule). `/contact` description is short                                                           |
| Canonical            | `new URL(Astro.url.pathname, siteUrl)`                                                                                                                                                                           | `layouts/Base.astro`                          | With `build.format: "file"`, `Astro.url.pathname` ends in `.html` at build time, so every canonical and `og:url` is wrong (F1). The 404 page also carries a canonical                                                                                      |
| Robots meta          | `noindex` prop, used by 404 only                                                                                                                                                                                 | `layouts/Base.astro`                          | Fine                                                                                                                                                                                                                                                       |
| Open Graph, Twitter  | `og:type/site_name/locale/title/description/url/image` with 1200x630, `twitter:card` summary_large_image                                                                                                         | `layouts/Base.astro`, `pages/og/[key].png.ts` | No `og:image:alt`, no `twitter:image:alt`. `og:url` inherits the `.html` bug                                                                                                                                                                               |
| Structured data      | One `@graph` on every page: `Person` (name, jobTitle, url, email, 2 `hasCredential`, address, `sameAs` GitHub) and `ProfessionalService` (name, description, url, email, founder, areaServed Worldwide, address) | `lib/structured-data.ts`                      | All facts trace to `site.config.ts` (Verified). No `WebSite`, no `BreadcrumbList` on use cases, no `Service` entries, no page-level `WebPage`. `ProfessionalService` is a LocalBusiness subtype, which implies a visitable place; worth reviewing in SEO-2 |
| Sitemap              | `@astrojs/sitemap`, 8 clean URLs, 404 excluded                                                                                                                                                                   | `astro.config.ts`                             | No `lastmod`. Consistent with nginx, inconsistent with canonicals                                                                                                                                                                                          |
| robots.txt           | Built: `User-agent: * / Allow: / / Sitemap: ...`                                                                                                                                                                 | `pages/robots.txt.ts`                         | Live file differs: Cloudflare prepends its managed block (F5)                                                                                                                                                                                              |
| Images               | No `<img>` elements anywhere. Drawings are inline SVG. OG PNGs generated with satori and resvg                                                                                                                   | components, `lib/og-image.ts`                 | Decorative SVG labelling not audited here (SEO-3 alt text pass)                                                                                                                                                                                            |
| Internal links       | Header nav, footer (`/work`, `/platform`, GitHub), contact band on every page, home accordion to use cases                                                                                                       | components                                    | Use case pages do not link to each other or to related services. Services link only to home anchors, `/platform` or `/contact`                                                                                                                             |
| Analytics, consoles  | None                                                                                                                                                                                                             |                                               | Search Console and Bing status unknown (question Q3)                                                                                                                                                                                                       |

## 4. Findings

Scores follow section 7 of SEO-PROGRAM.md: Impact and Confidence 1 to 3, Effort 1 to 3 (lower is
easier), Risk low, medium or high.

| #   | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                           | Evidence (how verified)                                                                                 | Status                                                    | Impact | Confidence | Effort | Risk                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------ | ---------- | ------ | -------------------------------- |
| F1  | Canonical and `og:url` on every page end in `.html` (home: `/index.html`), contradicting the sitemap, internal links and redirects. `/work` and `/work.html` both return 200                                                                                                                                                                                                                                                                      | Parsed `dist/*.html`; curl live: `/work.html` 200, `/index.html` 200; live HTML has the same canonicals | Verified                                                  | 3      | 3          | 1      | low                              |
| F2  | Cloudflare Email Address Obfuscation rewrites all mailto links, including both "Book a call" buttons, to `/cdn-cgi/l/email-protection#...` and shows "[email protected]" text; needs an injected script to work                                                                                                                                                                                                                                   | Diff of live HTML against `dist/` on all 8 indexable pages                                              | Verified                                                  | 2      | 3          | 1      | low                              |
| F3  | The nine services have no URLs; nothing can rank for a specific service except the four use cases                                                                                                                                                                                                                                                                                                                                                 | Route list, `content/services/`                                                                         | Verified (gap); whether to add pages is an SEO-1 decision | 3      | 2          | 3      | medium                           |
| F4  | `[[FILL: the availability and latency objectives ...]]` renders publicly under "SLOs" on `/platform`                                                                                                                                                                                                                                                                                                                                              | `grep` of `dist/platform.html`, `content/pages/platform.md:63`                                          | Verified                                                  | 2      | 3          | 1      | low                              |
| F5  | Live robots.txt is the Cloudflare managed block plus ours. It allows search crawlers (Googlebot, Bingbot) and disallows AI training crawlers (GPTBot, ClaudeBot, Google-Extended, CCBot, Applebot-Extended, others) and also `GoogleOther`, `Baiduspider`, `PetalBot`. AI search agents not listed (for example `OAI-SearchBot`, `PerplexityBot`) are allowed. `Content-Signal: search=yes,ai-train=no,use=reference`. Two `User-agent: *` groups | curl live `/robots.txt` vs `dist/robots.txt`                                                            | Verified                                                  | 2      | 2          | 1      | low                              |
| F6  | Mobile (375px) has no navigation: the header nav is `display: none` and there is no menu button. Mobile visitors reach `/work` and `/platform` only through the footer or the home accordion                                                                                                                                                                                                                                                      | Preview at 375px, computed style of `header nav`, no `header button`                                    | Verified                                                  | 2      | 3          | 2      | low                              |
| F7  | Home H1 and first two screens say nothing a buyer would search for; service language starts in the lede and the services section much further down                                                                                                                                                                                                                                                                                                | Heading outline from built HTML                                                                         | Verified (fact); effect on ranking is a Hypothesis        | 2      | 2          | 2      | medium (approved design)         |
| F8  | `/work` is titled and headed "Use cases" alone; the page has 265 words and no buyer phrasing in title or H1                                                                                                                                                                                                                                                                                                                                       | Built HTML                                                                                              | Verified                                                  | 2      | 2          | 1      | low                              |
| F9  | Use case pages are not interlinked and have no breadcrumb markup; each has only two internal links in                                                                                                                                                                                                                                                                                                                                             | Link extraction from `dist/`                                                                            | Verified                                                  | 1      | 2          | 1      | low                              |
| F10 | Two host-consolidation issues on the live domain (details in private notes, P1 and P2)                                                                                                                                                                                                                                                                                                                                                            | curl live                                                                                               | Verified                                                  | 2      | 3          | 1      | low (owner action at the edge)   |
| F11 | No `og:image:alt`; no `lastmod` in the sitemap; 404 page has a canonical                                                                                                                                                                                                                                                                                                                                                                          | Built HTML and sitemap                                                                                  | Verified                                                  | 1      | 3          | 1      | low                              |
| F12 | Structured data lacks `WebSite` and `Service` entities and uses `ProfessionalService` (a LocalBusiness type) for a remote practice                                                                                                                                                                                                                                                                                                                | `lib/structured-data.ts`                                                                                | Verified (facts); best shape is a Hypothesis for SEO-2    | 1      | 2          | 1      | low                              |
| F13 | Several meta descriptions are 170 to 190 characters; `/contact` is 75                                                                                                                                                                                                                                                                                                                                                                             | Built HTML                                                                                              | Verified (lengths); truncation is Observed behavior       | 1      | 2          | 1      | low                              |
| F14 | No branch protection on `main`, so a merge deploys even if CI has not passed                                                                                                                                                                                                                                                                                                                                                                      | `gh api` read                                                                                           | Verified                                                  | 1      | 3          | 1      | low (GitHub setting, owner only) |
| F15 | No measurement at all: no analytics, no verified Search Console or Bing (pending Q3), so SEO results cannot be seen yet                                                                                                                                                                                                                                                                                                                           | HTML, network panel                                                                                     | Verified for the site; consoles unknown                   | 2      | 3          | 1      | low                              |

### Answers to the open questions in section 4 of SEO-PROGRAM.md

- **Are the `/work` entries illustrative or client case studies?** They are written as service
  descriptions ("When teams bring me in", "What I cover", "How I work") under the lede "The work
  clients most often bring me in for ... Client names stay private." They contain no client
  names, dates or results, so they cannot be mistaken for named client work. They do draw on
  claimed real experience ("I have supported different clients on retainers"). The leftover
  internal field name `case-studies` and the `UC-0n` codes are not a problem for visitors.
  **Verified** by reading all four files and the built pages.
- **Does any placeholder render publicly?** Yes, one: F4 on `/platform`. `[[AVAILABILITY]]` in
  `site.config.ts` does not render (no match in `dist/`). No `[[METRIC: ...]]` remains in content.
- **Search Console and Bing verification:** no verification tags in the HTML. DNS TXT verification
  cannot be seen from here without a DNS lookup of records the owner controls. Question Q3.

## 5. Blockers and risks

- **No hard blocker.** Nothing is `noindex` by mistake, robots allows search crawlers, all pages
  return 200 with full HTML, the sitemap is valid.
- **Wrong canonicals (F1)** are the one issue that can actively hurt indexing: Google may choose
  the `.html` URLs, ignore the canonical as inconsistent, or split signals. It is a small, safe fix.
- **Conversion path depends on an edge rewrite (F2)**: if the Cloudflare script fails, is blocked,
  or the visitor has JavaScript off, the main call to action goes to a Cloudflare page instead of
  opening email.
- **Production risk of SEO changes is low**: static output, no server code; the main risks are
  copy rule violations (caught by the schemas) and design regressions (checked in preview).
- **Process risk:** `main` is unprotected (F14), so the final PR should only be merged after the
  `web` workflow is green on the branch.

## 6. Prioritized plan for SEO-1 to SEO-7, adjusted

| Phase                             | Focus after this audit                                                                                                                                                                                                                                                                                                                   |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SEO-1 Keywords                    | Main open question is F3: which services deserve their own page, and whether the four use cases become the service pages (they already read like service pages). Validate seeds, owner confirms which services they really sell (Jenkins, EKS, SOC 2 scope). Decide positioning language for the home H1 area and `/work` title (F7, F8) |
| SEO-2 Technical                   | F1 canonicals and `og:url` (first), F11 small metadata fixes, F12 structured data shape plus `BreadcrumbList`, sitemap `lastmod`, F5 robots policy decision (keep Cloudflare's block, or allow AI search crawlers explicitly), F10 owner instructions for host redirects, Lighthouse or PageSpeed baseline on the live site              |
| SEO-3 On-page                     | Copy for whatever pages SEO-1 maps, F4 placeholder, F8 `/work` title and lede, F9 internal links between use cases and services, description lengths (F13), SVG labelling                                                                                                                                                                |
| SEO-4 Trust and conversion        | F2 email obfuscation (owner turns it off, or the site uses another pattern), F6 mobile navigation, booking tool decision, LinkedIn URL, FAQ review (the FAQ file says its answers are drafts awaiting owner review)                                                                                                                      |
| SEO-5 Appearance and distribution | Search Console and Bing setup instructions, sitemap submission, OG previews, off-site profile consistency                                                                                                                                                                                                                                |
| SEO-6 Content                     | Check redesign phase 8 ("Cloud proof library") overlap before proposing a guides collection                                                                                                                                                                                                                                              |
| SEO-7 Measurement                 | F15. Options include Search Console only, Cloudflare Web Analytics at the edge, or numbers from the existing nginx JSON log                                                                                                                                                                                                              |

## 7. Not recommended, and why

- **Switching `build.format` to `directory`**: would change every URL to a trailing slash form and
  fight the nginx rules. Fixing the canonical calculation is smaller and safer.
- **Adding analytics now**: SEO-7 decides measurement; nothing third party is added without the
  privacy and CSP write-up the program requires.
- **City or country pages, or one page per tool**: doorway pages, rule 11.

## 8. Owner decisions and inputs needed

1. Q1. Do you agree the four use cases are presented clearly enough as "the kind of work I do"
   rather than named client case studies? (Yes or no.)
2. Q2. Will you remove the `[[FILL: ...]]` SLO line on `/platform` now (hide the section until
   phase 6) or supply the wording? (Hide or wording.)
3. Q3. Is Google Search Console or Bing Webmaster Tools already verified for
   nupurshahalabs.work? If so, can you share query or coverage data for SEO-1?
4. Q4. Is Cloudflare Email Address Obfuscation something you turned on deliberately? (Its fix is
   an edge setting only you can change; planned for SEO-4.)
5. Q5. For AI search engines (ChatGPT search, Perplexity, Google AI features): keep the current
   Cloudflare policy (no training, search allowed), or decide in SEO-2?
6. Q6. Do you want branch protection on `main` requiring the `web` checks before merge? (A
   GitHub setting only you change.)
7. Q7. Do you have a LinkedIn profile URL to add to `site.config.ts` (it feeds `sameAs` and the
   footer)?

Owner answers (2026-12-05) and the resulting decisions are in `01-keyword-strategy.md` section 6.

## Checks run

| Command                                                    | Result                                                                                          |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `npm run build` (apps/web)                                 | Passed: 9 pages, 8 OG images, sitemap                                                           |
| HTML parse of `dist/**/*.html` (scratch script)            | Extracted titles, descriptions, canonicals, robots, OG, headings, links, JSON-LD for every page |
| `curl` of live URL variants, robots.txt, sitemaps, headers | Results above and in private notes                                                              |
| Live HTML vs `dist/` diff                                  | Only difference: Cloudflare mailto rewriting and the injected decode script                     |
| Preview at 375px and desktop, console, network             | No console errors, no CSP violations, only same-origin requests; mobile nav hidden              |
| `gh api` branch protection (read-only)                     | `main` not protected                                                                            |

No site code or content changed in this phase.

## Sources to re-check in SEO-2 before changes

- Google Search Central, consolidate duplicate URLs and `rel=canonical`:
  https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- Google Search Central, sitemaps (`lastmod`):
  https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- Google, common crawlers and `Google-Extended`:
  https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers
- Cloudflare Email Address Obfuscation:
  https://developers.cloudflare.com/waf/tools/scrape-shield/email-address-obfuscation/
