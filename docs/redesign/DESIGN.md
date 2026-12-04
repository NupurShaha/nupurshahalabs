# Design spec (final, approved 2026-12-04)

> Public copy of the private planning document, sanitized for this repository. Where they differ, the private copy wins.


**Source of truth: `docs/redesign/prototype/index.html`.** It is a single self-contained file. Open it locally, for example with `python3 -m http.server` in `redesign/prototype`. Port it faithfully, then improve it. This file explains the intent behind it, so the port keeps what matters.

Where this spec and the master prompt (`Portfolio-Master-Prompt.md` section 9, design direction) disagree, **this spec wins**.

## Idea

"The site is the infrastructure." As you scroll, an isometric construction drawing assembles the real platform stage by stage: code, control plane, delivery, security, observability, cost. Then the page opens a read-only window into that running platform, and finally lists services, each linked to the proof above it.

Voice: calm, exact, quietly confident. An engineer's monograph, not a pitch.

## Hard rules

- **Light theme only.** No dark mode toggle. Force light values (`color-scheme: light`), even when the OS is dark.
- **No em dashes or en dashes** anywhere in the copy.
- Keep credentials to the list below. Never mention employers or personal circumstances.
- Credentials shown: Google Cloud Professional Cloud Architect, Google Cloud Associate Cloud Engineer, 6+ years. IST hours, with US hours available. Pricing on request.
- **No invented numbers.** Every number comes from live data, from the owner, or is a clearly labelled sample (`[[METRIC]]` placeholders in case studies).
- Everything editable lives in config and content files, never inside components (see ARCHITECTURE.md).
- Must not look AI-generated. No glassmorphism, no glowing gradients, no emoji icons, no stat-tile walls.

## Tokens

```
--bg   #ffffff   page
--ink  #111111   text, lines, primary buttons
--mut  #55554f   secondary text
--line #e4e4df   hairlines
--grid #f0f0ec   drawing grid, meter tracks
--c1   #ffffff   top faces of isometric boxes
--c2   #e6e6e1   concrete plane 1, pods
--c3   #d2d2cb   concrete plane 2
--con  #d8d8d4   concrete
--y    #ffe600   safety yellow: ONLY for what is new, moving or needs attention
--term #121211   terminal background
console band background #f6f6f3, window shadow 8px 8px 0 var(--c2) (hard, no blur)
```

- **Type:** Hanken Grotesk (400, 500, 600, 700) for everything. JetBrains Mono only in terminals, commit SHAs and SQL. Body 17px/1.6. h1 is large and tight (letter-spacing -0.02em). `font-variant-numeric: tabular-nums` on all live numbers.
- **Radii:** 10px buttons, 12px panels, 16px console window, 18px service cards, pills 999px.
- **Buttons:** 48px tall. Primary is black on white text; secondary is outlined. `:active { transform: scale(.97) }` with a 160ms ease-out.
- **Icons:** hand-drawn 24px stroke SVGs (1.6 stroke, round caps). No icon fonts.

## Motion rules (Emil Kowalski principles; the `emil:*` skills are installed)

- Curves: `--ease-out: cubic-bezier(.23,1,.32,1)` for entering, `--ease-in-out: cubic-bezier(.77,0,.175,1)` for moving on screen, linear for constant motion and line drawing. Never `ease-in`, never `scale(0)`, never `transition: all`.
- Animate only `transform` and `opacity`. Small exceptions: stroke-dashoffset for drawing, and fill on tiny SVG shapes.
- Hover effects only inside `@media (hover:hover) and (pointer:fine)`.
- `prefers-reduced-motion`: the story renders its final state, illustrations show their end frame, nothing loops.
- **No animation on high-frequency UI:** tab switches, terminal output and the request log are instant.
- Ambient loops pause when off-screen (IntersectionObserver) and when the tab is hidden.

## Page structure (home)

1. **Header** (sticky, blurred white): cube logo with a yellow top, name; links Services, How it's built, Live platform, Ways to work, Contact; "Book a call" button.
2. **Scroll story** (`main.story`). On desktop, chapters are on the left and a sticky stage on the right holds an isometric SVG plus a small terminal. On phones (≤900px): intro, then a sticky stage at 48svh, then the chapters.
   - Intro: h1 "I build and run the cloud your product depends on.", lede, two CTAs, credentials line, "Scroll to build" hint.
   - Seven chapters. Scroll progress scrubs the drawing; there is no autoplay.
     1. **It starts as code.** VCN and subnet draw in; the Terraform plan types.
     2. **Then it gets a control plane.** Node and four namespaces (web, gitops, observe, system) and pods appear, first as pencil ghosts.
     3. **Code ships itself.** Pipeline stations (build, scan, sign, registry). A yellow token travels, Argo rolls the web pod (a yellow new pod replaces the old one).
     4. **Every door stays closed.** Cloudflare cloud, outbound tunnel to Traefik, a bad packet is blocked.
     5. **It tells me before you notice.** Scrape lines to Prometheus, a chart card, the "OOMKilled, alert fired" and "Pod replaced, alert resolved" labels (no replacement time until phase 6 measures a real one).
     6. **It costs what it needs.** A $0 cost tag; the text compares about $86 a month on AWS (r8g.large on demand in us-east-1, checked 2026-12-04 on a third-party price list; confirm on the AWS price list before launch).
     7. **And it's running right now.** Live KPIs (p95, 30-day uptime, pods ready, time since last deploy), then "Look inside the cluster" and "Book a call". The drawing keeps looping packets and the pipeline token.
   - Technique: no animation library. `progress()` sums each chapter's clamped progress past a reading line (60% of the viewport on desktop, 78% on phones). `render(p)` sets opacity, transform and stroke-dashoffset. Isometric projection: `P(x,y,z) = [500 + (x-y)*0.866, 200 + (x+y)*0.5 - z]`. The terminal shows the lines for the current chapter, typed according to scroll progress.
3. **"Look inside the running platform."** (`#inside`): a read-only console window with five tabs, plus a four-item safety strip. Full behaviour is below.
4. **"What I can do for your team"** (`#services`): sticky index on the left (numbered list, active item in bold, progress rail) and nine **stacked sticky cards** on the right. Each card slides over the previous one; covered cards scale down 4% per layer from the top, which makes a deck. Each card has the number, title, one-line pitch, three bullets, "Typical timeline" and a proof link (some links switch the console tab). An animated SVG drawing plays only while the card is in front.
   - The nine services and their drawings:
     - Cloud setup and migration: workloads move into an AWS landing zone.
     - Infrastructure as Code: `main.tf` lines type in, then the VPC, EKS and RDS appear, "3 to add".
     - Kubernetes and containers: a pod is OOMKilled, replaced in yellow, then scaled from 2 to 4 pods.
     - CI/CD and GitOps: a token passes build, scan, sign and deploy, ending "synced and healthy".
     - Platform engineering: a cursor clicks Deploy, a progress bar fills, "Live in staging".
     - Observability and SRE: a line draws with a spike over the p95 target, the bell rings, "Back under target".
     - Managed DevOps and on-call: a 24-hour IST ring with a rotating dot, and Paged, Acknowledged, Mitigated, Write-up shared.
     - Security and DevSecOps: good packets pass the shield and a bad one bounces, "Blocked".
     - Cloud cost optimization: bars shrink from dashed "before" outlines, "Same traffic, smaller bill".
   - On phones the index list is hidden, cards are a single column with the drawing on top, and each card is `min(600px, 100svh - 150px)` tall.
5. **Ways to work together:** Audit (1 to 2 weeks, fixed scope), Project (milestones), Retainer (monthly). "Pricing on request. Every engagement starts with a free 30-minute call."
6. **Contact band** (black): "Tell me what keeps breaking." with IST and US hours and two CTAs.
7. **Footer:** provenance ("Deployed from <sha> via Argo CD, image signed"), Status, GitHub, LinkedIn.

## Console behaviour (`#inside`)

- The tabs are a proper ARIA tablist: arrow keys, Home and End all work. Switching is instant.
- Status line: a yellow pulsing dot, "Live, read-only", "synced HH:MM:SS".
- **Cluster:**
  - KPIs: nodes, pods ready, CPU in use, memory in use.
  - Namespace rows, each with pod squares. Grey means running, a yellow stripe means pending, dashed and faded means terminating, and solid yellow means just created.
  - Clicking a pod shows its detail: namespace, node, age, restarts, image, and CPU and memory bars with a 600ms ease-out transition.
  - An events feed (the last six).
  - **"Delete a demo pod":** picks a sandbox pod, which terminates, a new one goes Pending, is Scheduled, Pulled and Started, and turns yellow for 14 seconds. It reports the real time taken, then the button counts down 10:00.
- **Delivery:**
  - KPIs: last deploy, deploys in 30 days, median commit to live, builds blocked by the scan.
  - An Argo line: sync and health, signature verified, SBOM summary.
  - A runs table: SHA, message, a four-segment stage bar (build black, scan grey, sign light grey, sync yellow; a failed scan is hatched), duration and result.
- **Traffic:** KPIs p95, p99, requests per minute and 5xx rate. A 30-minute line chart, a 30-day error-budget meter with a note, and a live request log (method, path, status, time, edge city; never IPs or user agents).
- **Database:**
  - KPIs: busy pooled connections, transactions per second, cache hit ratio, database size.
  - A PgBouncer pool grid (20 cells) and a transactions-per-second chart.
  - The slowest query shapes from pg_stat_statements (normalized, no parameters).
- **Terminal:**
  - A fixed allowlist: `kubectl get pods -n web`, `kubectl get nodes`, `kubectl top pods -n web`, `argocd app list`, `git log --oneline -3`, `curl -s /api/health`, `whoami`, `help`, `clear`.
  - Mutating kubectl verbs get a "Forbidden" line that points to the sandbox button. Anything else gets "not available".
  - Output is text only (`textContent`). Command chips sit below the input, and up and down arrows recall history.
- **Safety strip:** One door, read-only. Only safe fields leave. Your visit costs nothing. Abuse is boring.
- Ticks run every 2 seconds and only while the console is visible. The request log ticks every 1.3 seconds and only on the Traffic tab.

## Pages beyond home (MVP)

- `/work` and `/work/[slug]`: case studies from the content collection (CS-01, 02, 03 and 05 first, per the master prompt), with `[[METRIC]]` until the owner gives numbers.
- `/platform`: how this site is built and run. Architecture drawing, resource budget with real numbers, SLOs, security model, cost.
- `/contact`: booking link (from config) and a short brief form. The form can be added later; start with mailto.
- The lab pages from master prompt section 8 (incident replays, query lab and so on) are **later**, not MVP.

## Accessibility and quality bars

WCAG 2.2 AA, full keyboard use, visible focus, content readable without JS (the story degrades to text plus a static final drawing), Lighthouse 95+ on mobile, LCP under 2.5s, CLS under 0.05. Details are in master prompt section 11.
