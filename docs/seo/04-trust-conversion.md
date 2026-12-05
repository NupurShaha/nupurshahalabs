# SEO-4 Trust, credibility and conversion: findings and results

Date: 2026-12-05. Branch: `seo/program`. The owner asked to run SEO-4 to SEO-6 back to back and
apply the recommended changes directly, reviewing everything on localhost before the final push
(owner, in chat). So this file holds Part A and Part B together. Hard rules still applied: no
third-party scripts, embeds or trackers, and no console, DNS or Cloudflare changes.

## Summary

I walked the path from each entry page to an inquiry on desktop and at 320px and 375px, read the
contact page, the contact band, the header and the FAQ, and checked which trust signals are real
and visible. The booking link (Calendly, plain link), LinkedIn and email are all in place since
SEO-2. The one real blocker was mobile navigation: below 1000px the header had no links at all
(SEO-0 F6), so a phone visitor on a use case page could reach the other services only through the
footer. I added a menu that works without JavaScript, made the contact page say what the call
leads to and how pricing works, and left the FAQ wording alone because the missing objections
need facts only the owner has.

## Findings

| #   | Finding                                                                                                                                                                                                                                     | Evidence (how verified)                                   | Status   | Impact | Confidence | Effort | Risk |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------- | ------ | ---------- | ------ | ---- |
| R1  | No navigation below 1000px: `nav { display: none }` and no menu button. Phone visitors see only the logo and "Book a call"                                                                                                                  | `components/Header.astro`; preview at 375px               | Verified | 3      | 3          | 2      | low  |
| R2  | Every page has two booking paths: the header button and the contact band, both from `bookingHref()` (Calendly). `/contact` adds a brief by email and a copy-email button. No form, so nothing to fail                                       | Built HTML; `site.config.ts`                              | Verified | n/a    | 3          | n/a    | n/a  |
| R3  | `/contact` says the call is free and when you will hear back, but not what the call leads to or how pricing works. Both facts exist elsewhere (FAQ "How do we get started?", `site.pricing` on the home page only)                          | `pages/contact.astro`; `faq.yaml`; `WaysToWork.astro`     | Verified | 2      | 3          | 1      | low  |
| R4  | Real trust signals now visible: two Google Cloud certifications and "6+ years running production" (cloud page, SEO-3), the live platform and `/platform`, GitHub and LinkedIn in the footer and on `/contact`, response time, working hours | Built HTML                                                | Verified | n/a    | 3          | n/a    | n/a  |
| R5  | The FAQ covers price, clouds, hours, existing tools, compliance and how to start. It does not cover three common objections: how production access is granted, contracts and NDAs, and minimum engagement size                              | `faq.yaml`                                                | Verified | 2      | 2          | 1      | low  |
| R6  | Use cases cannot be mistaken for named client work: `/work` says "Client names stay private", and no page names a client or shows a logo                                                                                                    | `content/pages/work.md`; built HTML                       | Verified | n/a    | 3          | n/a    | n/a  |
| R7  | No testimonial, client logo, case study number or public review exists. None was added (rule 7)                                                                                                                                             | Content files                                             | Verified | 2      | 3          | n/a    | n/a  |
| R8  | `hours.availability` is still the `[[AVAILABILITY]]` placeholder in `site.config.ts`. It renders on no page today                                                                                                                           | `grep availability` in `components/`, `pages/`: no reader | Verified | 1      | 3          | 1      | low  |

## Changes made

| #   | Change                                                                                                                                                                                                                                                                                                                                                                                                                        | Files                                                                                  | Why |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --- |
| A1  | Narrow-screen menu: a `details` and `summary` disclosure labeled "Menu" (new `menuLabel` in `ui.yaml`), shown below 1000px, with the same nav links as the desktop header in a full-width panel under the bar. 48px link rows, 44px button. Works without JavaScript; the header script only closes it when a link is chosen or Escape is pressed (focus returns to the button). No animation, so no motion review was needed | `components/Header.astro`, `scripts/header.ts`, `content.config.ts`, `content/ui.yaml` | R1  |
| A2  | Header fit on small phones: the logo no longer shrinks, the bar gap is 12px below 1000px, and at 360px and below only the logo shows (the link keeps its "Nupur Shaha, home" label)                                                                                                                                                                                                                                           | `components/Header.astro`                                                              | R1  |
| A3  | `/contact`: a second line under the hours: "After the call you get a suggested starting point, an audit, a project or a retainer." followed by `site.pricing`                                                                                                                                                                                                                                                                 | `pages/contact.astro`, `content/pages/contact.md`                                      | R3  |

## Not recommended, and why

- **Calendly inline embed, popup widget or a contact form**: each adds third-party script or a
  backend, a CSP change and privacy notes. The plain Calendly link already works (decided
  2026-12-05).
- **Writing FAQ answers for R5 now**: the answers are facts about how you work (access, contracts,
  minimums). Writing them without you would invent business details (rule 7).
- **A "trusted by" strip or testimonials**: none exist that can be shown.
- **A sticky mobile "Book a call" bar**: the header button is already on screen at all times.

## Owner inputs that would add trust (optional, any time)

1. Production access: how do clients usually give you access (their SSO, a named account, VPN,
   read-only first)? One or two lines become a FAQ answer.
2. Contracts: do you sign the client's NDA or contract, or use your own? Any minimum engagement?
3. A testimonial you have permission to use, with the person's role (no client name needed).
4. Availability wording to replace `[[AVAILABILITY]]` in `site.config.ts` (for example "Taking new
   work from January"), or leave it unused.

## Checks run

| Command                                                     | Result                                                                                                                        |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `npm run ci` (apps/web)                                     | Passed: lint, Prettier, `astro check` 0 errors 0 warnings, build                                                              |
| Preview at 375px: open the menu, measure, follow "Work"     | Panel 375px wide under the bar, six links at 48px each, navigation to `/work` worked, no horizontal scroll, no console errors |
| Preview at 320px, 361px and 375px: header element positions | No overlaps; at least 12px between logo, "Book a call" and "Menu"; menu button inside the 16px gutter                         |
| Preview at desktop width                                    | Desktop nav unchanged, menu hidden                                                                                            |
