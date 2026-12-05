# SEO-5 Search appearance and distribution: findings and results

Date: 2026-12-05. Branch: `seo/program`. Run in the same session as SEO-4 and SEO-6 on the
owner's direction, with recommended changes applied directly. Consoles, DNS and profiles are off
limits, so most of this phase is instructions for the owner.

## Summary

Search Console (Domain property) and Bing Webmaster Tools are already set up and the sitemap is
submitted (SEO-1 and SEO-2). What was left: a way to tell Bing and other IndexNow engines about
changes, a check of how each key page will look in results and in shares now that SEO-3 changed
the titles, and a checklist to make the name, role and links match across LinkedIn and GitHub.
I added an IndexNow key file and a **manual-only** workflow that submits the live sitemap's URLs
when the owner runs it. Nothing is sent automatically.

## Findings

| #   | Finding                                                                                                                                                                                                                                                    | Evidence (how verified)                                    | Status                                         | Impact | Confidence | Effort | Risk |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------- | ------ | ---------- | ------ | ---- |
| D1  | Search Console and Bing are set up; the sitemap is submitted. The early "Couldn't fetch" status was due for a re-check on 2026-12-07                                                                                                                       | PROGRESS.md owner actions; DNS TXT record checked in SEO-1 | Verified (setup); status not checkable here    | 2      | 3          | 1      | low  |
| D2  | After the final merge, six pages have new titles (`/`, `/work`, four use cases) and three have new H1s. Google picks changes up on its next crawl; asking for a recrawl of those six speeds that up                                                        | SEO-3 Part B                                               | Verified                                       | 2      | 2          | 1      | low  |
| D3  | IndexNow: free, no script on any page, one public key file. Used by Bing, Yandex and others; **Google does not use it**. For a site of 8 URLs that changes a few times a month the gain is small but real for Bing (which also feeds some AI answer tools) | indexnow.org documentation, read 2026-12-05                | Verified (how it works); benefit is Hypothesis | 1      | 2          | 1      | low  |
| D4  | Snippets: every indexable page now has a unique title of 21 to 63 characters and a description of 75 to 159 characters, so results should show them whole on desktop. Google can still rewrite either                                                      | `dist/` parse after SEO-3                                  | Verified (lengths)                             | n/a    | 3          | n/a    | n/a  |
| D5  | Share previews: each page has its own 1200x630 image with the page's H1, a small label and `og:image:alt`. The use case images now show the new H1s ("SOC 2 and ISO 27001 infrastructure readiness" and so on)                                             | `src/lib/og-cards.ts`; built `/og/*.png`                   | Verified                                       | n/a    | 3          | n/a    | n/a  |
| D6  | Sitelinks: Google decides them; the clear header nav, the new mobile menu and descriptive page titles are what a site can do                                                                                                                               | Google site appearance docs                                | Verified                                       | n/a    | 2          | n/a    | n/a  |
| D7  | Off-site consistency is not checkable from here (LinkedIn needs a sign-in). The site and JSON-LD say: name "Nupur Shaha", role "DevOps and Site Reliability Engineering Consultant", positioning "DevOps and SRE consultant for SaaS teams on AWS and GCP" | `site.config.ts`, `home.md`                                | Verified (site side)                           | 2      | 2          | 1      | low  |

## Changes made

| #   | Change                                                                                                                                                                                                                                                                                                                                     | Files                                             | Why |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- | --- |
| I1  | `indexNowKey` in `site.config.ts` (a random 32-character key; public by design) and a build-time endpoint serving it at `/indexnow.txt`. Not linked and not in the sitemap. An empty key turns the file off                                                                                                                                | `site.config.ts`, new `src/pages/indexnow.txt.ts` | D3  |
| I2  | `.github/workflows/indexnow.yml`, **`workflow_dispatch` only**, `permissions: {}`, no third-party actions and no checkout. It reads the key from the live `/indexnow.txt` and the URLs from the live sitemap, posts them to `api.indexnow.org` and fails on anything but 200 or 202. Run it by hand after a deploy that matters for search | new `.github/workflows/indexnow.yml`              | D3  |

Why manual and not part of `web.yml`: the digest commit happens before Argo CD rolls out, so an
automatic ping would point engines at pages that may still show the old version, and most deploys
change nothing a search engine cares about.

## Owner instructions

**After the final SEO merge is live**

1. Search Console, URL Inspection: inspect and press "Request indexing" for
   `https://nupurshahalabs.work/`, `/work`, `/work/fractional-devops-retainer`,
   `/work/production-database-migrations`, `/work/security-audit-readiness` and
   `/work/cloud-infrastructure-management`. Once per URL; repeating does not help.
2. Search Console, Sitemaps: check that `sitemap-index.xml` shows "Success" (the early
   "Couldn't fetch" should be gone). If not, tell me and I will check the live sitemap again.
3. GitHub, Actions tab, workflow **indexnow**, "Run workflow" on `main`. The log should say
   "Submitted 8 URLs, HTTP 200" (or 202). If it says 403, the key file is not live yet: wait for
   Argo CD to finish and run it again.
4. Bing Webmaster Tools, IndexNow section: after a day, the submitted URLs should be listed.

**Off-site profile checklist (any time)**

| Profile       | Check                                                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LinkedIn      | Name exactly "Nupur Shaha". Headline close to the site's line: "DevOps and SRE consultant for SaaS teams on AWS and GCP". Website field `https://nupurshahalabs.work`. The two Google Cloud certifications under Licenses |
| GitHub        | Profile name "Nupur Shaha", bio with the same one line, website `https://nupurshahalabs.work`. Optionally pin the `nupurshahalabs` repository: it is the platform the site describes                                      |
| Google Cloud  | If your Credly or Google Cloud certification badges are public, link the site from that profile too                                                                                                                       |
| Anything else | Only list where buyers look and where you would actually take work. No paid links, link exchanges or low-quality directories                                                                                              |

The site already links LinkedIn and GitHub in the footer, on `/contact` and in `sameAs`, so once
the profiles link back, the name and role agree in both directions.

## Not recommended, and why

- **Automatic IndexNow pings from `web.yml`**: see above.
- **Cloudflare "Crawler Hints"**: Crawler Hints is a Cloudflare
  setting (off limits here, and it pings on cache changes, not content changes). The workflow does
  the same job with nothing to switch on.
- **Verification meta tags in the page**: both consoles are already verified through DNS or import.
- **Directory and marketplace listings bought for links**: link schemes (Google spam policies).

## Checks run

| Command                                                                                                   | Result                                                                                   |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `npm run ci` (apps/web)                                                                                   | Passed                                                                                   |
| `dist/indexnow.txt`                                                                                       | 33 bytes: the 32-character key and a newline                                             |
| `grep indexnow dist/sitemap-0.xml`                                                                        | No match: the key file is not in the sitemap                                             |
| Dry run of the workflow script against the live sitemap (read-only), body built with a dummy key, no POST | 8 URLs extracted; JSON body has `host`, `key`, `keyLocation`, `urlList`                  |
| `prettier --write` on the workflow                                                                        | Parsed as valid YAML. `actionlint` is not installed here, so GitHub validates it on push |

Not run: the real POST (the key file is not live until the merge, and submitting is the owner's
step 3).

## Sources (read 2026-12-05)

- IndexNow documentation (key file, bulk POST, response codes): https://www.indexnow.org/documentation
- Bing, IndexNow getting started: https://www.bing.com/indexnow/getstarted
- Google, ask Google to recrawl your URLs: https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl
- Search Console Help, URL Inspection tool: https://support.google.com/webmasters/answer/9012289
- Search Console Help, Sitemaps report: https://support.google.com/webmasters/answer/7451001
