# SEO-7 Measurement and ongoing improvement: findings and plan

Date: 2026-12-05. Branch: `seo/program`. Part A (options and recommendation) and the one small
on-site piece that needs no new tool, the script-free booking source tags, are in this commit. The
measurement approach itself is the owner's choice (question 1).

## Summary

The site already has two sources of truth that need no script on any page: Google Search Console
and Bing Webmaster Tools (set up in SEO-1), and its own nginx request log, which the gateway
already stores for 35 days with no IP address and no user agent. What is missing is a link between
a visit and an inquiry. I recommend **option A: Search Console and Bing, plus the existing request
log, plus booking source tags and a short inquiry log the owner keeps**. It adds no third party,
no cookie, no consent banner and no CSP change. Cloudflare Web Analytics (option B) is the only
option worth adding later, and only if option A leaves a real question unanswered after three
months.

## Findings

| #   | Finding                                                                                                                                                                                                                                                                                                  | Evidence (how verified)                                                                   | Status                     | Impact | Confidence | Effort | Risk   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------- | ------ | ---------- | ------ | ------ |
| M1  | Search Console (Domain property) and Bing Webmaster Tools are set up and the sitemap is submitted. They give impressions, clicks, CTR and position per query and per page, and index coverage, with no code on the site                                                                                  | PROGRESS.md owner actions; DNS TXT record checked in SEO-1                                | Verified (setup)           | 3      | 3          | 1      | low    |
| M2  | nginx logs one JSON line per request (time, method, path, status, duration, Cloudflare ray id), deliberately without IP or user agent. The gateway ingests it into the `requests` table, strips query strings, hides non-2xx paths and deletes rows after 35 days                                        | `apps/web/nginx/default.conf`; `apps/gateway/internal/ingest`, `store/store.go` (`Prune`) | Verified (code)            | 2      | 3          | 1      | low    |
| M3  | Those counts include crawlers and cannot be split from people (no user agent, by design). They are useful as a trend per page, not as a visitor count                                                                                                                                                    | Same                                                                                      | Verified                   | n/a    | 3          | n/a    | n/a    |
| M4  | Nothing connects a booking to the page or button it came from. Every "Book a call" button was the same plain Calendly URL                                                                                                                                                                                | `bookingHref()` in `site.config.ts` before this change                                    | Verified                   | 2      | 3          | 1      | low    |
| M5  | Calendly records the five standard UTM tags on a scheduling link and lets you filter the Meetings page by them. No script is needed for a plain link                                                                                                                                                     | Calendly help, "How to track conversions with UTM parameters", read 2026-12-05            | Verified (docs)            | 2      | 2          | 1      | low    |
| M6  | Cloudflare already injects its Web Analytics beacon at the edge, and the CSP blocks it, so it collects nothing (SEO-2 F4; owner keeps it as is). Making it work needs `script-src static.cloudflareinsights.com`; data goes to this site's own `/cdn-cgi/rum`, so `connect-src 'self'` already covers it | Cloudflare Web Analytics FAQ, read 2026-12-05; `nginx/security-headers.conf`              | Verified (docs and config) | 1      | 2          | 1      | medium |
| M7  | Email inquiries (mailto) cannot be attributed without asking the sender. A one-line inquiry log the owner keeps is the honest way to measure inquiry quality, which is the program's real goal                                                                                                           | SEO-PROGRAM.md section 2                                                                  | Verified                   | 3      | 3          | 1      | low    |
| M8  | No query data exists yet for the target clusters: the property is new and the SEO changes are not live. Every target below is a **Hypothesis** until three months of Search Console data exist                                                                                                           | PROGRESS.md                                                                               | Verified                   | n/a    | 3          | n/a    | n/a    |

## Measurement options

| Option                                                                      | What it tells you                                                                     | Privacy and consent                                               | Performance      | Cost                                    | CSP                                                 | Verdict                        |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------- | --------------------------------------- | --------------------------------------------------- | ------------------------------ |
| **A. Search Console and Bing, request log, booking tags, inquiry log**      | Search demand, clicks and CTR per query and page; hits per page; bookings per button  | No script, no cookie, nothing new collected on the site           | None             | Free                                    | No change                                           | **Recommended**                |
| B. A plus Cloudflare Web Analytics (fix the edge injection)                 | Adds people-only page views, referrers, countries, Core Web Vitals from real visitors | Cookieless, no personal identifiers per Cloudflare; a third party | One small script | Free                                    | Add `static.cloudflareinsights.com` to `script-src` | Later, only if A is not enough |
| C. Self-hosted analytics on the cluster (for example Umami or Plausible CE) | Like B, first party                                                                   | No third party, but a new data store of visitor events to run     | One small script | No fee; node memory, a database, upkeep | `connect-src` to own endpoint                       | Not now: cost of running it    |
| D. Search Console only                                                      | Search side only                                                                      | None                                                              | None             | Free                                    | No change                                           | Too little: no inquiry link    |

## Changes made

| #   | Change                                                                                                                                                                                                                                                                                                                                                                                | Files                                                                                                                         | Why    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------ |
| K1  | `contact.bookingTags` flag (on) in `site.config.ts`. `bookingHref(placement)` adds `utm_source=nupurshahalabs.work`, `utm_medium=website` and `utm_content=<button>` to the Calendly link. Buttons: `header`, `landing`, `contact-band` (every page's closing band), `contact-page`, `llms-txt`. The email fallback is unchanged. Setting the flag to `false` restores the plain link | `site.config.ts`, `components/Header.astro`, `Landing.astro`, `ContactBand.astro`, `pages/contact.astro`, `pages/llms.txt.ts` | M4, M5 |

Why this is not tracking on the site: the tags are part of a link, read only by Calendly when
someone books, and say which button was used. Nothing runs or is stored in the visitor's browser,
and the visitor can see the tags in the address bar. Calendly already receives the site's origin
through the `Referrer-Policy: strict-origin-when-cross-origin` header.

## KPIs

Reviewed monthly. No targets yet (M8): the first three months set the baseline.

| KPI                                                | Source                                                       | Why it matters                                                |
| -------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------- |
| Qualified inquiries per month                      | Inquiry log (owner)                                          | The program's goal                                            |
| Inquiry quality: fit, budget, became work (yes/no) | Inquiry log (owner)                                          | Separates useful discovery from noise                         |
| Bookings per button and source                     | Calendly Meetings page, filtered by UTM                      | Which pages and buttons lead to calls                         |
| Impressions and clicks per target cluster          | Search Console Performance, query regex filters below        | Visibility for the searches chosen in SEO-1                   |
| CTR on `/`, `/work` and the four use case pages    | Search Console Performance, Pages tab                        | Whether titles and descriptions earn the click                |
| Indexed pages vs sitemap pages                     | Search Console Pages report; Bing Site Explorer              | Every indexable page (8 today, more with guides) should be in |
| Core Web Vitals status                             | Search Console Core Web Vitals report (needs enough traffic) | Page experience; may say "not enough data" for a while        |
| Hits per page (trend only, crawlers included)      | `requests` table, query below                                | Early signal before Search Console has data                   |

Search Console query filters (Performance, Query, "Custom (regex)"), one per SEO-1 cluster:

| Cluster                 | Regex                                      | Target page                             |
| ----------------------- | ------------------------------------------ | --------------------------------------- |
| Fractional and retainer | `fractional\|retainer\|ongoing devops`     | `/work/fractional-devops-retainer`      |
| Database migration      | `migrat\|cutover\|postgres\|mysql`         | `/work/production-database-migrations`  |
| Audit readiness         | `soc ?2\|iso ?27001\|audit`                | `/work/security-audit-readiness`        |
| Cloud infrastructure    | `cloud infra\|gcp\|aws\|terraform\|pulumi` | `/work/cloud-infrastructure-management` |
| Brand                   | `nupur\|shaha`                             | `/`                                     |

## Inquiry log (owner keeps it privately)

One row per inquiry, in a private note or spreadsheet, never in this repository: date; channel
(Calendly or email); for Calendly, the `utm_content` value shown with the booking; "how did you
find me?" in the sender's words if they say; fit (yes, partly, no); became work (yes, no, open).
No names or company details are needed for measurement. Calendly lets you add an optional
question to the booking form ("How did you hear about me?"); that is a Calendly setting, so it is
the owner's choice (question 3).

## Hits per page from the request log

Read-only, run by the owner against the gateway database (connection details stay out of this
public repository). Counts include crawlers (M3), so compare months, not absolute numbers.

```sql
SELECT path, count(*) AS hits
FROM requests
WHERE source = 'site'
  AND method = 'GET'
  AND status = 200
  AND ts > now() - interval '30 days'
  AND path NOT LIKE '/\_astro/%'
  AND path NOT LIKE '/og/%'
  AND path !~ '\.(css|js|woff2?|png|svg|ico|xml|txt|json)$'
GROUP BY path
ORDER BY hits DESC;
```

## Monthly review checklist

Copy into a private note each month (first working day). About 30 minutes.

1. **Search Console, Pages:** indexed count equals the sitemap count; read any "Crawled, currently
   not indexed" or "Duplicate" reasons; inspect and request indexing for new or changed pages.
2. **Search Console, Sitemaps:** `sitemap-index.xml` shows "Success" and the right URL count.
3. **Search Console, Performance (last 28 days vs previous):** clicks and impressions per cluster
   regex; pages with high impressions and low CTR are title and description candidates; note new
   queries that match real work (new guide or FAQ ideas) and queries that do not (ignore them).
4. **Bing Webmaster Tools:** Search Performance and Site Explorer; IndexNow submissions after any
   run of the `indexnow` workflow.
5. **Core Web Vitals:** Search Console report; if it has no data, run PageSpeed Insights on `/` and
   one use case page, mobile and desktop, and record the date and numbers.
6. **Calendly:** bookings this month by `utm_content`.
7. **Inquiry log:** count, fit, became work. This is the number that matters.
8. **Request log query:** hits per page trend.
9. **Broken links:** `npm run build` in `apps/web` and the internal link check from SEO-PROGRAM.md
   section 8; spot-check outbound links (LinkedIn, GitHub, Calendly).
10. **Content refresh:** any page or guide whose facts changed (tools, versions, prices, what you
    offer); any `[[METRIC: ...]]` or `[[AVAILABILITY]]` you can now fill with a real value.
11. **Hard rules re-check:** no third-party script, no invented numbers, no dashes in copy, nothing
    private in the public repo (SEO-PROGRAM.md section 5).
12. Record one line per month in `docs/seo/PROGRESS.md` (or privately): what changed and what
    you will try next.

Quarterly, after three months of data: set the first targets from the baseline, decide whether
option B is needed (question 4), and revisit parked keywords from `01-keyword-strategy.md` that
now show impressions.

## Not recommended, and why

- **Google Analytics or a tag manager**: third-party script and cookies, a consent banner, CSP
  changes, and more data than a one-person consulting site needs (rule 12).
- **Self-hosted analytics now (option C)**: a new database of visitor events to run, back up and
  secure on a small node, for numbers option A mostly gives already.
- **Adding referrer or user agent to the nginx log**: the gateway's ingest and sanitisers are the
  most security-sensitive code here (ADR 0004), and the log was kept free of them on purpose.
- **Calendly's embed or popup for its built-in tracking**: loads Calendly's script and iframe,
  which the 2026-12-05 decision ruled out.
- **Tagging mailto links**: email clients ignore it; the inquiry log covers email.
- **Widening the CSP for the Cloudflare beacon now**: owner decision 2026-12-05 stands until
  question 4 is answered.

## Owner decisions and inputs needed

1. Measurement approach: A (recommended), B, C or D?
2. Keep the booking source tags (K1)? (Yes, or set `bookingTags: false`.)
3. Add the optional "How did you hear about me?" question in Calendly? (Yes or no; you set it.)
4. Revisit Cloudflare Web Analytics (option B) after three months of option A? (Yes or no.)
5. Where will you keep the inquiry log and the monthly notes? (Any private place; not this repo.)

## Checks run

| Command                                                               | Result                                                                                                                                                                |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run ci` (apps/web)                                               | Passed (lint, format check, type check, build of 9 pages)                                                                                                             |
| `grep calendly` in `dist/index.html`, `contact.html`, a use case page | Each button has its own `utm_content`: `header`, `landing`, `contact-band` on `/`; `header`, `contact-page` on `/contact`; `header`, `contact-band` on use case pages |
| `dist/llms.txt`                                                       | Booking link ends `utm_content=llms-txt`                                                                                                                              |
| Dev server preview, header "Book a call"                              | Link carries the tags; no console errors                                                                                                                              |

## Sources (read 2026-12-05)

- Calendly Help, how to track conversions with UTM parameters: https://calendly.com/help/how-to-track-conversions-with-utm-parameters
- Cloudflare Web Analytics FAQ (CSP, `/cdn-cgi/rum`): https://developers.cloudflare.com/web-analytics/faq/
- Search Console Help, Performance report: https://support.google.com/webmasters/answer/7576553
- Search Console Help, Performance report common tasks (high impressions, low CTR): https://support.google.com/webmasters/answer/17010961
