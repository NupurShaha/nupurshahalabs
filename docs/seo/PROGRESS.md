# SEO program progress

| Phase                             | Part A (audit)  | Approved   | Part B (implement) | Branch        | Notes                                                                         |
| --------------------------------- | --------------- | ---------- | ------------------ | ------------- | ----------------------------------------------------------------------------- |
| SEO-0 Discovery                   | done 2026-12-05 | 2026-12-05 | n/a                | `seo/program` | `00-baseline-audit.md`; Q1 to Q7 answered (see 01 section 6)                  |
| SEO-1 Keywords                    | done 2026-12-05 | pending    | n/a                | `seo/program` | `01-keyword-strategy.md`; owner decisions 1 to 5 open                         |
| SEO-2 Technical                   | not started     |            | not started        | `seo/program` | Next. F1 canonicals first; approved: remove SLO placeholder, add LinkedIn URL |
| SEO-3 On-page                     | not started     |            | not started        | `seo/program` |                                                                               |
| SEO-4 Trust and conversion        | not started     |            | not started        | `seo/program` | F2 email obfuscation, F6 mobile nav                                           |
| SEO-5 Appearance and distribution | not started     |            | not started        | `seo/program` |                                                                               |
| SEO-6 Content strategy            | not started     |            | not started        | `seo/program` | Check overlap with redesign phase 8 first                                     |
| SEO-7 Measurement                 | not started     |            | not started        | `seo/program` |                                                                               |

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
- 2026-12-05: owner direction: focus only on what grows qualified discovery and inquiries; drop
  low-value items (for example `llms.txt`, IndexNow, FAQ markup) unless evidence shows a benefit.

## Owner actions outstanding

- Decisions 1 to 5 in `01-keyword-strategy.md` section 8 (page map, positioning), SEO-1,
  2026-12-05.
- Turn off Cloudflare Email Address Obfuscation (01 section 7A), SEO-1, 2026-12-05.
- Verify Google Search Console with a DNS TXT record and submit the sitemap; optionally import
  into Bing (01 section 7B and 7C), SEO-1, 2026-12-05.
- Branch protection on `main` requiring the `web` check, before the final SEO merge, SEO-1,
  2026-12-05.
- Edge fixes for `www` and the preview host (private notes P1, P2), SEO-0, 2026-12-05.

## Where the last session stopped

SEO-1, Part A complete and committed on `seo/program` (`docs/seo/01-keyword-strategy.md`). Next
step: owner answers decisions 1 to 5 (they can be answered at the start of the SEO-2 session),
then SEO-2 Part A (technical audit), whose Part B starts with F1 canonicals plus the two
already-approved changes: remove the `/platform` SLO placeholder and add the LinkedIn URL.
