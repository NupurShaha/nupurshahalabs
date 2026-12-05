# SEO-2 Technical SEO: Part A findings

Date: 2026-12-05. Branch: `seo/program` (base `main` at 21a9c2c, unchanged since SEO-0). Nothing
on the site was changed in this part. Host-level details stay in `docs/private/seo/` (P1, P2).

## Summary

I rebuilt the site, parsed every page in `dist/`, checked the live site with read-only requests,
and re-read the current Google Search Central guidance. Nothing blocks crawling or indexing, but
three things need fixing: the canonical and `og:url` on every page still point to `.html` URLs
(F1, unchanged since SEO-0); the `.html` and `/index` duplicates and the `/404` path all answer
200; and Cloudflare now injects its Web Analytics beacon into every page, where our CSP blocks it
and logs an error. I recommend one batch of small changes (canonicals first, then the already
approved items, structured data, `llms.txt`), one optional nginx change, and one Cloudflare
switch for the owner. Lab performance numbers could not be measured this session (see F9).

## Findings

Scores follow SEO-PROGRAM.md section 7. Verified means checked this session, with the method.

| #   | Finding                                                                                                                                                                                                                                                                                                                                                      | Evidence (how verified)                                                                                                                         | Status                                   | Impact | Confidence | Effort | Risk   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------ | ---------- | ------ | ------ |
| F1  | Canonical and `og:url` end in `.html` on all 9 pages (home: `/index.html`), while the sitemap and every internal link use clean URLs. `Base.astro` builds them from `Astro.url.pathname`, which ends in `.html` with `build.format: "file"`. `Header.astro` already strips it for `aria-current`                                                             | Parsed `dist/*.html` (scratch script); `curl` live `/work` shows `canonical .../work.html`                                                      | Verified                                 | 3      | 3          | 1      | low    |
| F2  | Duplicate URLs answer 200: `/work.html`, `/index.html`, `/index`, `/work/<slug>.html`. Once F1 is fixed the canonicals point the right way, but a 301 is the stronger signal                                                                                                                                                                                 | `curl -w '%{http_code}'` on live variants                                                                                                       | Verified                                 | 2      | 3          | 2      | medium |
| F3  | `/404` answers **200** with the not-found page (nginx `try_files $uri.html`); `/404.html` and unknown paths correctly answer 404. The page is `noindex`, so harm is small, but it is a soft 404. The 404 page also carries a canonical, which a `noindex` page should not                                                                                    | `curl` live; built `404.html`                                                                                                                   | Verified                                 | 1      | 3          | 1      | low    |
| F4  | Cloudflare injects the Web Analytics (RUM) beacon into HTML served to browsers. Our CSP blocks it, so it collects nothing and logs a CSP error on every page view (Lighthouse counts console errors under Best Practices). Plain `curl` does not get the script, which is why SEO-0 missed it                                                                | Browser pane console on live `/`; `curl` with a browser user agent shows the `static.cloudflareinsights.com` script tag; no such tag in `dist/` | Verified                                 | 1      | 3          | 1      | low    |
| F5  | Structured data: one `@graph` of `Person` and `ProfessionalService` on every page. `ProfessionalService` is a `LocalBusiness` subtype, which Google describes for places like a restaurant or store. No `WebSite` entity (Google's site-name feature reads it from the home page). No `Service` or `BreadcrumbList` on the use case pages                    | `lib/structured-data.ts`; JSON-LD parsed from `dist/`; Google docs (sources below)                                                              | Verified (facts); best shape is judgment | 2      | 2          | 1      | low    |
| F6  | No `og:image:alt` (or `twitter:image:alt`) on any page                                                                                                                                                                                                                                                                                                       | Parsed `dist/`                                                                                                                                  | Verified                                 | 1      | 3          | 1      | low    |
| F7  | Sitemap has no `lastmod`. Google uses it only when it is consistently accurate and reflects significant changes; a build date on every URL would be inaccurate                                                                                                                                                                                               | `dist/sitemap-0.xml`; Google sitemap docs                                                                                                       | Verified                                 | 1      | 2          | 2      | low    |
| F8  | Robots: built file is `Allow: /` plus the sitemap. Live file is Cloudflare's managed block (search allowed, AI training crawlers disallowed, `Content-Signal: search=yes,ai-train=no,use=reference`) followed by ours. Two `User-agent: *` groups are merged by crawlers under RFC 9309. Matches the owner's Q5 decision; no change                          | `curl` live `/robots.txt` vs `dist/robots.txt`                                                                                                  | Verified                                 | 1      | 3          | n/a    | n/a    |
| F9  | Performance not measured this session: the PageSpeed Insights API returned "quota exceeded" for keyless requests, and the browser pane was hidden, which makes timing numbers unreliable. Static facts: no `<img>`, fonts self-hosted with two preloads, all JS as same-origin modules, HTML `no-cache`, `/_astro/` cached a year, CLS observed 0 on desktop | PSI API response; pane state; built HTML                                                                                                        | Verified (facts); metrics not measured   | 2      | 1          | 1      | low    |
| F10 | `[[FILL: ...]]` SLO placeholder still renders on `/platform` (owner approved removal, Q2). The page also shows a yellow "Draft. Planned values are replaced with measured ones before launch." badge, which reads oddly on a live site                                                                                                                       | `content/pages/platform.md:63` and `draftNote`; built HTML                                                                                      | Verified                                 | 2      | 3          | 1      | low    |
| F11 | LinkedIn and Calendly URLs are approved but not yet in `site.config.ts` (`linkedinUrl` and `bookingUrl` are empty, so "Book a call" is still a `mailto:` link)                                                                                                                                                                                               | `site.config.ts`; live header link                                                                                                              | Verified                                 | 2      | 3          | 1      | low    |
| F12 | `llms.txt` returns 404 (expected; approved by owner direction). Evidence it helps is weak: Google says its AI features do not use it, and a 2026 Ahrefs study found most such files get no requests. Cheap and harmless                                                                                                                                      | `curl` live; sources below                                                                                                                      | Verified (404); value is Hypothesis      | 1      | 1          | 1      | low    |
| F13 | FAQ markup: Google stopped showing FAQ rich results on 2026-05-07 and removed the feature's documentation on 2026-06-15. `FAQPage` is still valid schema.org and other systems can read it. `faq.yaml` still says its answers are drafts awaiting owner review                                                                                               | Google Search Central changelog; `content/faq.yaml` header                                                                                      | Verified                                 | 1      | 1          | 1      | low    |
| F14 | Host duplicates unchanged: private notes P1 (`www` still 404) and P2 (preview host serves a full copy, 200)                                                                                                                                                                                                                                                  | `curl` live                                                                                                                                     | Verified                                 | 2      | 3          | 1      | low    |

Other checks with no issue: every page has `lang="en"`, one H1, a unique title, `og:image` at
1200x630 that returns 200 `image/png`; `http` 301s to `https`; trailing slashes 301 to the
slashless URL; query strings do not create new canonicals (fixed with F1); paths are lowercase and
uppercase variants return 404; all copy, headings, links and JSON-LD are in the raw HTML; the only
inline scripts are `application/ld+json` and `application/json` data, both allowed by the CSP.
Internal link structure and the services-to-use-case linking are SEO-3 work (SEO-0 F9).

## Proposed changes (need approval)

Grouped so each is one small, reviewable change. B1 to B4 were already approved in principle;
they are listed so you can see exactly what will change.

| #   | Change                                                                                                                                                                                                                                                                                                                                                                                                          | Files                                                                                                   | Why      | Design or function impact                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------- |
| B1  | Canonical and `og:url` use the clean URL (`/`, `/work`, `/work/<slug>`). One shared helper turns the build path into the public path; the header's `aria-current` uses the same helper. `noindex` pages get no canonical                                                                                                                                                                                        | new `src/lib/paths.ts`, `layouts/Base.astro`, `components/Header.astro`                                 | F1, F3   | None visible                                                                                       |
| B2  | Remove the `## SLOs` heading and its `[[FILL]]` line from `/platform`                                                                                                                                                                                                                                                                                                                                           | `content/pages/platform.md`                                                                             | F10 (Q2) | One section fewer on `/platform`                                                                   |
| B3  | Set `linkedinUrl` to `https://www.linkedin.com/in/nupur-shaha` and `bookingUrl` to the Calendly link, as a plain link (no Calendly script or embed). Update the stale `bookingUrl` comment                                                                                                                                                                                                                      | `site.config.ts`                                                                                        | F11      | Every "Book a call" button opens Calendly; LinkedIn appears in the footer, `/contact` and `sameAs` |
| B4  | `og:image:alt` and `twitter:image:alt` on every page. The OG image shows the page title, so the alt is built from the page's existing title copy (no new hard-coded text)                                                                                                                                                                                                                                       | `layouts/Base.astro`                                                                                    | F6       | None visible                                                                                       |
| B5  | Structured data reshaped, all facts still from `site.config.ts` and the content files: `ProfessionalService` becomes `Organization` (same properties plus `sameAs`); add `WebSite` (`name`, `url`, `publisher`) on the home page only; on each use case page add a `Service` (`name`, `description`, `url`, `provider` pointing to the Person `@id`, `areaServed`) and a `BreadcrumbList` (home, `/work`, page) | `lib/structured-data.ts`, `layouts/Base.astro` (a prop for page-level items), `pages/work/[slug].astro` | F5       | None visible                                                                                       |
| B6  | `/llms.txt`: plain Markdown built at build time from `site.config.ts` and the content files: who, what, the four service pages with their summaries, `/platform`, contact. Its few headings go in a content entry, not the code                                                                                                                                                                                 | new `pages/llms.txt.ts`, a new strings entry in `content/`                                              | F12      | New URL only; not linked from pages                                                                |
| B7  | `FAQPage` JSON-LD on the home page from `faq.yaml`. **Only if you confirm the six FAQ answers are approved** (question 2); otherwise it waits for SEO-4's FAQ review                                                                                                                                                                                                                                            | `lib/structured-data.ts`, `pages/index.astro`                                                           | F13      | None visible                                                                                       |
| B8  | Optional nginx change: 301 `/<path>.html` and `/index` to the clean URL, and make `/404` answer 404. Placed inside the page `location`, not at server level, so the internal `/404.html` error page keeps working; security headers unchanged. Tested with the arm64 image build and `curl` against a local container                                                                                           | `nginx/default.conf`                                                                                    | F2, F3   | None visible; changes status codes of duplicate URLs only                                          |

Order: B1 first (one commit-sized change), then B2 to B4, then B5 to B7, then B8 if approved.

## Owner actions (Cloudflare, not code)

1. **Turn off Cloudflare Web Analytics automatic injection (F4).** Cloudflare dashboard, zone
   `nupurshahalabs.work`, Analytics and Logs, Web Analytics, then disable the automatic setup (or
   remove the site). The beacon is blocked by our CSP today, so it measures nothing and only adds
   an error. Whether to measure with it properly (which needs a CSP change) is an SEO-7 decision.
2. **Host fixes P1 and P2 (F14)**: still outstanding from SEO-0; details in the private notes.
3. **Performance baseline (F9)**: open https://pagespeed.web.dev, test `https://nupurshahalabs.work/`
   and `https://nupurshahalabs.work/work/fractional-devops-retainer`, and paste the mobile and
   desktop scores into the chat. Or I retry the API next session (the keyless quota resets daily).
   Best done after F4 is off, so the console error does not skew Best Practices.
4. **Search Console sitemap status**: does the sitemap still show "Couldn't fetch"? (Re-check due
   2026-12-07.) After B1 is live, request indexing for `/` and the four `/work/<slug>` pages.

## Not recommended, and why

- **`lastmod` from the build date (F7)**: every URL would change on every deploy, which is the
  inaccurate pattern Google says it ignores. Revisit when SEO-6 adds dated articles, which have a
  real date field.
- **Changing robots.txt or the Cloudflare crawler policy (F8)**: matches the Q5 decision.
- **`Person` as `ProfilePage` main entity, `logo`, `aggregateRating`, `Review`**: no profile
  page, no raster logo, and no reviews exist; self-serving reviews are ineligible (rule 7).
- **Switching `build.format` to `directory`**: still larger and riskier than B1 (SEO-0 section 7).
- **`og:type` changes or `twitter:title` tags**: no measurable effect; X falls back to the OG tags.
- **Title and description lengths, home `title` field, `/work` naming**: on-page copy, SEO-3.

## Owner decisions and inputs needed

1. Approve B1 to B6 as listed? (Yes, or name the ones to drop.)
2. Are the six FAQ answers in `faq.yaml` approved as they stand, so B7 can go in? (Yes, or "wait
   for SEO-4".)
3. Approve the optional nginx change B8? (Yes or no.)
4. The yellow "Draft" badge on `/platform`: remove it now with B2, or leave it for SEO-3? (Remove
   or leave.)
5. Will you turn off the Cloudflare Web Analytics injection (owner action 1)? (Yes or keep.)

## Checks run (Part A)

| Command                                                                    | Result                                                                                         |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run build` (apps/web)                                                 | Passed: 9 pages, 8 OG images, sitemap index and `sitemap-0.xml` with 8 URLs                    |
| Scratch HTML parser over `dist/**/*.html`                                  | Titles, descriptions, canonicals, robots, OG, headings, SVG labelling, links, JSON-LD (parsed) |
| `curl` live: 20 URL variants, `http`, `www`, preview host, robots, headers | Results in F1 to F4, F8, F14                                                                   |
| `curl` live with a browser user agent                                      | Cloudflare beacon script present (F4)                                                          |
| Browser pane, live `/`, console                                            | One CSP error for the Cloudflare beacon; CLS 0 at 1024px (pane hidden, timings not used)       |
| PageSpeed Insights API, mobile and desktop, 2 URLs                         | Failed: keyless daily quota exceeded (F9)                                                      |

## Sources (read 2026-12-05)

- Google, consolidate duplicate URLs (avoid conflicting canonical and sitemap signals, link to the
  canonical, absolute URLs): https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- Google, build a sitemap (`lastmod` used only when consistently accurate; `priority` and
  `changefreq` ignored): https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- Google, site names (`WebSite` with `name` and `url` on the home page): https://developers.google.com/search/docs/appearance/site-names
- Google, organization structured data (no required properties; `LocalBusiness` for physical
  places): https://developers.google.com/search/docs/appearance/structured-data/organization
- Google, breadcrumb structured data (still supported): https://developers.google.com/search/docs/appearance/structured-data/breadcrumb
- Google Search Central documentation updates (FAQ rich result removed 2026-05-07, docs removed
  2026-06-15): https://developers.google.com/search/updates
- `llms.txt` evidence: Ahrefs study of 137K sites, https://ahrefs.com/blog/llmstxt-study/ ; Search
  Engine Land, https://searchengineland.com/does-llms-txt-matter-467740
- RFC 9309, Robots Exclusion Protocol (groups for the same user agent are combined):
  https://www.rfc-editor.org/rfc/rfc9309

---

## SEO-2 Technical: Part B results

Date: 2026-12-05. Owner approval in chat: B1 to B6 and B8, remove the `/platform` draft badge
(after the SLO line). B7 (FAQ markup) was not approved and waits for the SEO-4 FAQ review.

### Summary

All approved changes are in. Canonical and `og:url` now use the clean URLs and match the sitemap
exactly. The old `.html` and `/index` forms 301 to them, and `/404` answers 404. Structured data,
image alt text, `llms.txt`, the LinkedIn and Calendly links and the `/platform` cleanup are done.
CI, the link check, the arm64 image and a browser check on the built image all pass. Nothing is
pushed; the changes go live with the single SEO PR at the end of the program.

### Owner answers recorded (2026-12-05)

- Cloudflare Email Address Obfuscation: off (owner).
- Cloudflare Web Analytics injection (F4): **kept on**. The owner could not find the setting and
  accepts the console error. Note: the beacon is blocked by the CSP and collects nothing; SEO-7
  decides measurement.
- Host fixes P1 and P2 (F14): owner unsure; deferred, still listed as outstanding.
- PageSpeed baseline (F9): later. Low risk on a light, static site.
- Search Console sitemap: fixed by the owner (it was a URL issue on submission).
- Not-recommended list: accepted as is; not to be re-proposed.

### What changed

| #   | File                                                                                                           | Before                                                                                                                                                                                   | After                                                                                                                                                                                                            | Reason |
| --- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| B1  | new `src/lib/paths.ts`; `layouts/Base.astro`; `components/Header.astro`                                        | canonical and `og:url` `https://nupurshahalabs.work/work.html`, home `/index.html`; 404 had a canonical                                                                                  | `https://nupurshahalabs.work/work`, home `https://nupurshahalabs.work/`; `noindex` pages get no canonical or `og:url`. The header's current-page check uses the same helper                                      | F1, F3 |
| B2  | `content/pages/platform.md`; `pages/platform.astro`                                                            | "SLOs" heading and `[[FILL: ...]]` line; yellow "Draft" badge; lede sentence "This page is a working draft: numbers marked as planned become measured values once the platform is live." | Heading, line, badge (markup, style and `draftNote` string) removed. The lede ends after "...for a paying client." so the page no longer calls itself a draft                                                    | F10    |
| B3  | `site.config.ts`                                                                                               | `bookingUrl: ""`, `linkedinUrl: ""`                                                                                                                                                      | Calendly link (plain link, no script) and `https://www.linkedin.com/in/nupur-shaha`. All four "Book a call" buttons open Calendly; LinkedIn shows in the footer, `/contact` and `sameAs`                         | F11    |
| B4  | new `src/lib/og-cards.ts`; `pages/og/[key].png.ts`; `layouts/Base.astro`                                       | no image alt                                                                                                                                                                             | `og:image:alt` and `twitter:image:alt`, for example "Nupur Shaha: Infrastructure security and audit readiness", from the same card list that draws the image                                                     | F6     |
| B5  | `lib/structured-data.ts`; `pages/index.astro`; `pages/work/[slug].astro`; `layouts/Base.astro` (`jsonLd` prop) | `Person` and `ProfessionalService`                                                                                                                                                       | `Person` (now with `worksFor`) and `Organization` (adds `sameAs`) on every page; `WebSite` on the home page; `Service` (provider: the Person) and `BreadcrumbList` (name, Use cases, page) on each use case page | F5     |
| B6  | new `pages/llms.txt.ts`; new `content/pages/llms.md` (its headings)                                            | `/llms.txt` 404                                                                                                                                                                          | Markdown summary: who, the five service URLs with their summaries, `/platform`, booking, email and profiles, all from config and content                                                                         | F12    |
| B8  | `nginx/default.conf`                                                                                           | `/work.html`, `/index.html`, `/index` 200; `/404` 200                                                                                                                                    | `/<page>.html` and `/index` 301 to the clean URL (query string kept, relative `Location`), inside the page location so the internal 404 page is untouched; `/404` returns 404                                    | F2, F3 |

### Checks run

| Check                                                                                   | Result                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run ci` (apps/web): lint, format check, `astro check`, build                       | Passed. 0 errors, 0 warnings, 0 hints; 9 pages built                                                                                                                                                                                         |
| Parse `dist/**/*.html`                                                                  | Canonicals equal the 8 sitemap URLs exactly; 404 has no canonical; one H1 per page; JSON-LD parses on every page; no `[[` placeholder on any page                                                                                            |
| Internal link check (scratch script over `dist/`)                                       | 196 internal `href` and `src` values, 0 broken                                                                                                                                                                                               |
| `docker buildx build --platform linux/arm64`                                            | Built                                                                                                                                                                                                                                        |
| Local container, `nginx -t` and `curl` on 23 paths                                      | Config valid. Clean URLs 200; `.html` and `/index` forms 301 once to the clean URL; `/404`, `/404.html`, unknown paths 404 with the not-found page and full security headers; `/healthz`, assets, robots, sitemap, `llms.txt`, OG images 200 |
| Kubernetes probes and gateway                                                           | Probes use `/healthz`; no deploy or gateway code refers to `.html` paths                                                                                                                                                                     |
| Browser pane on the built image: `/`, `/contact` at 375px, `/platform` at desktop width | Pages render as before; `/platform` reads cleanly with no SLO section or badge; booking buttons point to Calendly; header `aria-current` correct on `/work` and `/contact`; no console errors                                                |
| Calendly URL                                                                            | 200                                                                                                                                                                                                                                          |

Not checked: the live site (changes are not deployed), the Rich Results Test (needs the deployed
URL), and lab performance (deferred by the owner).

### Found during Part B (not changed)

- The OG images for `/work` and the use cases said "Case studies" and "Case study UC-0n", while
  the pages say "Use cases", and the labels were hard-coded. Fixed in the follow-up below.
- `content/pages/llms.md` carries `title`, `description` and `heading` only because the pages
  schema requires them; `llms.txt` uses its `strings`.
- `/platform` still has the heading "Resource budget (planned)". Its table is accurate as a plan;
  replacing it with measured values belongs to redesign phase 6. Left as is.

### After the owner merges the final SEO PR

1. `curl` live: canonicals on `/` and `/work`, a 301 from `/work.html`, 404 from `/404`, and
   `/llms.txt` 200.
2. Rich Results Test on `/` and one use case page (breadcrumbs).
3. Search Console URL inspection and "Request indexing" for `/` and the four use case pages.

### Follow-up, same day (owner, in chat)

The owner approved the six FAQ answers as written and asked me to handle the share image labels.

| #   | File                                                                       | Before                                                                                  | After                                                                                                                                                              |
| --- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B7  | `lib/structured-data.ts`, `pages/index.astro`, `content/faq.yaml` (header) | No FAQ markup; file marked "draft answers"                                              | `FAQPage` JSON-LD on the home page with the six questions and answers word for word from `faq.yaml`, which renders them on the same page; header now says approved |
| OG  | `lib/og-cards.ts`; `content/pages/work.md`, `platform.md`, `contact.md`    | Labels hard-coded: "Case studies", "Case study UC-01" to "UC-04", "Platform", "Contact" | Labels come from each page's `ogLabel` string: "Work" on `/work`, "Use case" on each use case (no code), "Platform", "Contact". The home image keeps the role line |

Checks: `npm run ci` passed (0 errors, 0 warnings); the home page JSON-LD parses and holds a
`FAQPage` with 6 questions; the regenerated `/work` and use case images were viewed and read
"Work" and "Use case". If SEO-3 renames `/work`, its image changes with the page heading, and the
labels are edited in the content files only.
