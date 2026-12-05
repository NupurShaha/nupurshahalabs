# SEO program progress

| Phase                             | Part A (audit)  | Approved   | Part B (implement) | Branch        | Notes                                                                 |
| --------------------------------- | --------------- | ---------- | ------------------ | ------------- | --------------------------------------------------------------------- |
| SEO-0 Discovery                   | done 2026-12-05 | 2026-12-05 | n/a                | `seo/program` | `00-baseline-audit.md`; Q1 to Q7 answered (see 01 section 6)          |
| SEO-1 Keywords                    | done 2026-12-05 | 2026-12-05 | n/a                | `seo/program` | `01-keyword-strategy.md`; closed. Page map and positioning A approved |
| SEO-2 Technical                   | done 2026-12-05 | 2026-12-05 | done 2026-12-05    | `seo/program` | `02-technical.md`; B1 to B8 in, plus share image labels               |
| SEO-3 On-page                     | done 2026-12-05 | 2026-12-05 | done 2026-12-05    | `seo/program` | `03-on-page.md`; C1 to C6, T1 to T17, W1, W2, W4 in; W3 dropped       |
| SEO-4 Trust and conversion        | done 2026-12-05 | 2026-12-05 | done 2026-12-05    | `seo/program` | `04-trust-conversion.md`; mobile menu, contact page lines             |
| SEO-5 Appearance and distribution | done 2026-12-05 | 2026-12-05 | done 2026-12-05    | `seo/program` | `05-appearance-distribution.md`; IndexNow key and manual workflow     |
| SEO-6 Content strategy            | done 2026-12-05 | 2026-12-05 | done 2026-12-05    | `seo/program` | `06-content-strategy.md`; guides model, five draft outlines           |
| SEO-7 Measurement                 | done 2026-12-05 |            | partial 2026-12-05 | `seo/program` | `07-measurement.md`; option A recommended, booking UTM tags in        |

## Decisions

- 2026-12-05: all SEO phases go on **one branch, `seo/program`** (cut from `main` at 21a9c2c),
  with **one commit per phase** (Part A and Part B may each be a commit). The branch is pushed and
  a single PR opened only after the last phase, so production deploys once. Owner, in chat. This
  replaces the per-phase `seo/<phase>-<topic>` branches in SEO-PROGRAM.md rule 2. Committing on
  this branch at the end of each phase is approved; pushing, the PR and merging still need the
  owner's word at the end.

- 2026-12-05: SEO-0 answers (owner, in chat). Q1 use cases are the real work, keep them. Q2
  remove the `/platform` SLO placeholder completely. Q3 no Search Console or Bing yet. Q4
  Cloudflare email obfuscation was not deliberate; turn it off (recommended). Q5 keep the current
  Cloudflare crawler policy (recommended). Q6 branch protection on `main` (recommended, low
  priority). Q7 LinkedIn `https://www.linkedin.com/in/nupur-shaha`.
- 2026-12-05: owner direction (revised): focus on what grows qualified discovery and inquiries,
  and do every on-site improvement within our control. `llms.txt` and `FAQPage` markup go into
  SEO-2, IndexNow into SEO-5. Owner, in chat.
- 2026-12-05: booking uses Calendly as a plain link in `site.contact.bookingUrl`, not Calendly's
  inline embed, popup widget or popup text (all three load Calendly's script and iframe, which
  need CSP changes and add third-party requests). Email obfuscation still to be turned off, because the email shown on every page breaks.

- 2026-12-05: SEO-2 approvals (owner, in chat): B1 to B6 and B8 approved; remove the `/platform`
  draft badge after the SLO line; B7 FAQ markup not approved yet (waits for the SEO-4 FAQ
  review). Cloudflare Web Analytics injection stays on: the owner accepts the console error.
  Not-recommended items in `02-technical.md` are closed.
- 2026-12-05: FAQ answers approved as written (owner, in chat); B7 FAQ markup added. Share image
  labels: owner left the choice to me; "Work" and "Use case", no UC codes, from content.
- 2026-12-05: SEO-1 closed. Owner approved the recommendations ("go ahead"): the keyword-to-page
  map (four use cases as the service pages, `/work` as the services hub, no new service pages
  now) and positioning option A. Open until SEO-3: a Kubernetes page only if the owner supplies
  first-hand examples; which buyer to serve first (retainer startups or single projects).

- 2026-12-05: SEO-3 approvals (owner, in chat): all proposed changes approved. Questions 1, 2 and
  4 to 7 unanswered, so the dependent items were left out (see `03-on-page.md` Part B).
- 2026-12-05: SEO-3 answers (owner, in chat): no Kubernetes page; keep the current use case order;
  retainer terms stay as written; do not mention compliance tools (has used Vanta, but not as a
  regular way of working); remove "(planned)" from `/platform`. No cloud infra example given, so
  W3 is dropped. SEO-3 closed.

- 2026-12-05: owner direction: run SEO-4, SEO-5 and SEO-6 in one session and apply the
  recommended changes directly; the owner reviews everything on localhost before the final push.
  One commit per phase. Hard rules (no third-party scripts, no console or DNS changes) still apply.
  Owner, in chat.

- 2026-12-05: SEO-7 run on the owner's standing direction to continue and commit. Only the
  script-free booking source tags (K1) were applied; the measurement approach (options A to D in
  `07-measurement.md`) waits for the owner. No CSP change, no new script. Owner, in chat.

## Owner actions outstanding

- SEO-7 questions 1 to 5 (`07-measurement.md`): measurement approach (A recommended), keep the
  booking tags, optional Calendly "How did you hear about me?" question, revisit Cloudflare Web
  Analytics after three months, where to keep the inquiry log, 2026-12-05.
- Monthly review checklist from the first full month after the final SEO merge, SEO-7, 2026-12-05.

- Optional trust inputs (access, contracts, a testimonial, availability wording), SEO-4,
  2026-12-05, see `04-trust-conversion.md`.
- After the final SEO merge: request indexing for `/`, `/work` and the four use case pages, check
  the sitemap status, run the `indexnow` workflow once (steps in `05-appearance-distribution.md`),
  SEO-3 and SEO-5, 2026-12-05.
- Off-site profile checklist (LinkedIn, GitHub), SEO-5, 2026-12-05.
- Fill in the pilot guide (`content/guides/mysql-to-postgresql-cutover-runbook.md`), and say
  whether a real Loki example exists for guide 5, SEO-6, 2026-12-05.
- Branch protection on `main` requiring the `web` check, before the final SEO merge, SEO-1,
  2026-12-05.
- Edge fixes for `www` and the preview host (private notes P1, P2; owner unsure, deferred),
  SEO-0, 2026-12-05.
- PageSpeed Insights baseline for `/` and one use case page, mobile and desktop (owner: later),
  SEO-2, 2026-12-05.

## Owner actions completed

- 2026-12-05: Search Console sitemap fetch error fixed by the owner (a URL issue on submission).

- 2026-12-05: Calendly event created; booking URL `https://calendly.com/nupur-shaha/free-discovery-call`
  (added to `site.contact.bookingUrl` in SEO-2 Part B, as a plain link).
- 2026-12-05: Cloudflare Email Address Obfuscation turned off. Verified: no
  `email-protection` links or decode script on `/`, `/contact`, `/work`, `/platform` (curl).
- 2026-12-05: Google Search Console set up. Verified: `google-site-verification` TXT record on
  the apex (dig). Bing Webmaster Tools set up (owner report; not checkable from here).
- 2026-12-05: sitemap `https://nupurshahalabs.work/sitemap-index.xml` submitted in Search Console;
  it showed a fetch error. Checked live the same day: the index and `sitemap-0.xml` return 200
  `text/xml`, are valid, list all 8 indexable pages, and also return 200 to a Googlebot user agent;
  robots.txt allows them and points to the index. Nothing on the site blocks it, and the error is
  not caused by unpushed commits. A fetch error right after submitting is common and usually clears
  on Google's next try. SEO-2 re-checks the status.

## Where the last session stopped

SEO-7 Part A done and K1 (booking UTM tags) applied 2026-12-05, one commit on `seo/program`. Not
pushed. All SEO phases have now run. Next: the owner answers the SEO-7 questions and reviews the
whole branch on localhost; then the final push and one PR on the owner's word.
