# SEO program progress

| Phase                             | Part A (audit)  | Approved | Part B (implement) | Branch        | Notes                                                 |
| --------------------------------- | --------------- | -------- | ------------------ | ------------- | ----------------------------------------------------- |
| SEO-0 Discovery                   | done 2026-12-05 | pending  | n/a                | `seo/program` | `00-baseline-audit.md`; owner questions Q1 to Q7 open |
| SEO-1 Keywords                    | not started     |          | n/a                | `seo/program` | Next                                                  |
| SEO-2 Technical                   | not started     |          | not started        | `seo/program` | Start with F1 (canonical and `og:url` end in `.html`) |
| SEO-3 On-page                     | not started     |          | not started        | `seo/program` |                                                       |
| SEO-4 Trust and conversion        | not started     |          | not started        | `seo/program` | F2 email obfuscation, F6 mobile nav                   |
| SEO-5 Appearance and distribution | not started     |          | not started        | `seo/program` |                                                       |
| SEO-6 Content strategy            | not started     |          | not started        | `seo/program` | Check overlap with redesign phase 8 first             |
| SEO-7 Measurement                 | not started     |          | not started        | `seo/program` |                                                       |

## Decisions

- 2026-12-05: all SEO phases go on **one branch, `seo/program`** (cut from `main` at 21a9c2c),
  with **one commit per phase** (Part A and Part B may each be a commit). The branch is pushed and
  a single PR opened only after the last phase, so production deploys once. Owner, in chat. This
  replaces the per-phase `seo/<phase>-<topic>` branches in SEO-PROGRAM.md rule 2. Committing on
  this branch at the end of each phase is approved; pushing, the PR and merging still need the
  owner's word at the end.

## Owner actions outstanding

- Answer Q1 to Q7 in `00-baseline-audit.md` section 8, SEO-0, 2026-12-05.
- Edge fixes for `www` and the preview host (private notes P1, P2), SEO-0, 2026-12-05.

## Where the last session stopped

SEO-0, Part A complete and committed on `seo/program`. Next step: owner answers Q1 to Q7 (they can
be answered at the start of the SEO-1 session), then SEO-1 Part A (buyer profiles, seed
validation with WebSearch, keyword-to-page map, positioning options).
