# SEO-6 Content strategy and topical authority: findings and results

Date: 2026-12-05. Branch: `seo/program`. Run in the same session as SEO-4 and SEO-5 on the
owner's direction, with recommended changes applied directly.

## Summary

The problem-led searches from SEO-1 (a stuck migration, an audit request, a CI bill, a logging
bill) are answered today by vendor docs and how-to posts, with few consultant pages. A small set
of guides written from the owner's own work is the realistic way to show up there and to send
those readers to the matching service page. I checked the redesign's phase 8 first: it publishes
recorded cloud builds as case studies, so it does not overlap with written guides. I built the
content model and the page template, wrote five outlines as drafts, and made sure nothing new is
published until the owner fills a guide in: production builds no guide page today.

## Findings

| #   | Finding                                                                                                                                                                                         | Evidence (how verified)                                                    | Status     | Impact | Confidence | Effort | Risk |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------- | ------ | ---------- | ------ | ---- |
| G1  | Phase 8 ("Cloud proof library") publishes recorded EKS and GKE builds as case studies with images and video. It has no written guides or articles, so a guides collection does not duplicate it | `redesign/phases/P8-cloud-proof-library.md`                                | Verified   | n/a    | 3          | n/a    | n/a  |
| G2  | Every candidate guide has a first-hand angle already named in a use case file (MySQL to PostgreSQL with replication, MariaDB 10.0 to 11.8, SOC 2 Type II evidence, CircleCI to GitHub Actions)  | Use case files; SEO-1 section 5                                            | Verified   | 3      | 2          | 2      | low  |
| G3  | The site has no place for dated, authored articles: no collection, no template, no Article markup                                                                                               | `content.config.ts`, `src/pages/`                                          | Verified   | 2      | 3          | 2      | low  |
| G4  | The Loki logging guide has no first-hand example on the site yet (SEO-1 flagged it). It stays in the plan only if the owner has one                                                             | `cloud-infrastructure-management.md` mentions cost reviews, not Loki costs | Verified   | 1      | 2          | n/a    | n/a  |
| G5  | Ranking for these queries is a **Hypothesis**: no Search Console data for them yet. Re-check impressions in SEO-7 after the first guide has been live for a few weeks                           | No query data                                                              | Hypothesis | n/a    | 1          | n/a    | n/a  |

## Editorial plan

The order follows the owner's buyer priority (use case order unchanged, SEO-3 answer 2) and how
much first-hand detail already exists.

| #   | Working title                                                       | Query cluster                                                              | Buyer stage                     | First-hand angle only the owner can give                               | Links to                                | Owner supplies                                                                                       |
| --- | ------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 1   | Moving from MySQL to PostgreSQL with live replication (**pilot**)   | zero downtime MySQL to PostgreSQL migration, production database migration | Solution aware, close to hiring | A real cutover with continuous replication, runbook and validation     | `/work/production-database-migrations`  | Situation, replication tool, schema surprises, runbook, validation, one lesson, numbers if shareable |
| 2   | Major-version database upgrades in production                       | MariaDB, Cassandra, Redis major upgrades                                   | Problem aware                   | MariaDB 10.0 to 11.8, Cassandra 3 to 5, Redis 4 to 7 per change window | `/work/production-database-migrations`  | The path for each engine, what broke, how rollback was rehearsed                                     |
| 3   | SOC 2 infrastructure evidence on AWS and GCP                        | SOC 2 infrastructure controls AWS, SOC 2 evidence GCP                      | Problem aware, deadline         | What auditors actually asked for in SOC 2 Type II and ISO 27001 audits | `/work/security-audit-readiness`        | The requests, how evidence was collected, what the team kept doing                                   |
| 4   | Moving CI from CircleCI to GitHub Actions                           | migrate CircleCI to GitHub Actions, reduce CI cost                         | Solution aware                  | A real CI migration for cost and speed                                 | `/work/cloud-infrastructure-management` | Why, what mapped over, what changed, the switch, numbers if shareable                                |
| 5   | Cutting logging costs with Loki without losing the signals you need | Loki logging costs too high                                                | Problem aware                   | Only if the owner has a real example (G4)                              | `/work/cloud-infrastructure-management` | The real example, or "drop it"                                                                       |

Pace: one guide at a time, starting with the pilot. A second guide only after the first is live,
so the template and the review loop are proven on one piece first.

## Changes made

| #   | Change                                                                                                                                                                                                                                                                                                                                       | Files                                                          | Why    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------ |
| N1  | `guides` collection: `title`, optional `seoTitle`, `description`, optional `author` (falls back to `site.name`), `published` and `updated` dates, `useCase` (the service page it supports), `queryCluster` (planning only, never rendered), `draft` (default true). A published guide must have a `published` date. The no-dash rule applies | `content.config.ts`                                            | G3     |
| N2  | `getGuides()`: production returns published guides only; the dev server also returns drafts so the owner can review outlines on localhost                                                                                                                                                                                                    | `lib/content.ts`                                               | G3     |
| N3  | Guide page at `/guides/<slug>`: H1, description, author and dates, the body, and a box linking to the matching service page, then the contact band. Drafts show a "Draft outline" label and are `noindex`. A published guide with any `[[...]]` placeholder **fails the build**                                                              | new `pages/guides/[slug].astro`, new `content/pages/guides.md` | G3     |
| N4  | `Article` JSON-LD for published guides (author and publisher are the Person `@id`, `about` points to the service's `@id`), plus `BreadcrumbList` (home, service, guide). A share image per published guide                                                                                                                                   | `lib/structured-data.ts`, `lib/og-cards.ts`                    | G3     |
| N5  | Use case pages list their published guides ("Guides on this topic") above the related services line. Nothing shows until a guide is published                                                                                                                                                                                                | `pages/work/[slug].astro`, `content/pages/work.md`             | G2     |
| N6  | Five outlines as drafts, every first-hand detail marked `[[FILL: ...]]` or `[[METRIC: ...]]` for the owner. No general web knowledge is presented as the owner's experience                                                                                                                                                                  | new `content/guides/*.md`                                      | G2, G4 |

No `/guides` index page and no nav link yet: an index with one entry would be thin. Add both with
the second published guide.

## How to publish a guide (owner)

1. Open the draft in `apps/web/src/content/guides/`, replace every `[[FILL: ...]]` with your own
   words, and each `[[METRIC: ...]]` with a number you can defend or remove the sentence.
2. Review it at `http://localhost:4350/guides/<file name>` with the dev server.
3. When it reads right, set `draft: false` and add `published: YYYY-MM-DD`. The build fails if a
   placeholder is left, which is intended.
4. After it is live: request indexing for the guide in Search Console and run the `indexnow`
   workflow (SEO-5).

## Not recommended, and why

- **Writing the articles now**: without the owner's substance they would be general web knowledge
  presented as experience (rule 7, Google's helpful content guidance).
- **A blog with many short posts or one page per keyword**: thin and doorway risk (rule 11).
- **Building guide pages in production as "coming soon"**: empty pages would be thin content.
- **A separate `notes` collection for short updates**: no evidence buyers want it; revisit later.

## Checks run

| Command                                                             | Result                                                                                                                                                                                                     |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run ci` (apps/web)                                             | Passed: lint, Prettier, `astro check` 0 errors 0 warnings, build                                                                                                                                           |
| Production build output                                             | No `dist/guides/`, no guide share image, no guide in the sitemap                                                                                                                                           |
| Dev server, `/guides/mysql-to-postgresql-cutover-runbook`           | Renders with the draft label, `noindex`, no Article markup; `/work/production-database-migrations` lists its two guides; no console errors                                                                 |
| Test build with the pilot set to published (then restored to draft) | Built the page with Article and BreadcrumbList, a share image, a sitemap entry and the link from its use case page. With the guard in place the same test fails the build on the placeholders, as intended |

## Sources (read 2026-12-05)

- Google, creating helpful, reliable, people-first content: https://developers.google.com/search/docs/fundamentals/creating-helpful-content
- schema.org Article: https://schema.org/Article
