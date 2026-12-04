# Target architecture and build plan

> Public copy of the private planning document, sanitized for this repository. Where they differ, the private copy wins.


Verify current versions of every tool and chart before using them; do not trust versions written here. 

## Shape

```
Visitor ─► Cloudflare (DNS, TLS, WAF, rate limits, Turnstile, cache)
             │  outbound-only Cloudflare Tunnel (cloudflared in-cluster)
             ▼
        OCI A1 VM, 2 OCPU / 12 GB, Ubuntu 22.04, k3s (single node)
          ├─ site      Astro static build served by nginx-unprivileged (arm64), 2 replicas
          ├─ gateway   Go service: the ONLY backend the browser talks to (/api/live/*)
          ├─ data      PostgreSQL 16 + PgBouncer (+ pg_stat_statements), small
          ├─ sandbox   demo Deployment (3 tiny pods) behind a hard ResourceQuota
          ├─ gitops    Argo CD (app-of-apps from the NEW repo)
          ├─ observe   Prometheus (+ Alertmanager), Grafana (private), Loki + a working log agent
          └─ system    Traefik, cert-manager (maybe unnecessary behind the tunnel), sealed-secrets, coredns
GitHub Actions (native arm64 runners) ─► build, Trivy, Syft SBOM, cosign keyless ─► GHCR ─► Argo CD
```

Use the two Always Free E2 micro VMs (unused today) for things that must live **outside** the cluster: an external uptime probe and the status page (phase 6).

## New repository layout

```
apps/web/                 Astro site
  src/site.config.ts      brand, domain, nav, contact, booking link, hours, credentials, feature flags
  src/content/            content collections (Zod schemas): services, case-studies, ways-to-work, faq, chapters
  src/components/         Story, Stage (isometric SVG), Console (+ tabs), ServiceStack, Card drawings, ...
  src/lib/live.ts         data adapter: mock | snapshot | live (same TypeScript types)
apps/gateway/             Go telemetry gateway
deploy/argocd/            app-of-apps
deploy/apps/<name>/       kustomize bases and overlays (or small Helm charts)
infra/terraform/oci/      the VM, network and so on, state in OCI Object Storage (S3-compatible backend)
infra/terraform/cloudflare/
infra/terraform/aws-reference/, gcp-reference/   phase 8, validated in CI, applied only for recordings
docs/adr/, docs/runbooks/
.github/workflows/
```

**Configurability rule:** changing the brand, contact details, service copy or a case study must only touch `site.config.ts` or a file in `src/content/`. Components read from those; they never hard-code copy.

## Console data contract (shared by the mock adapter and the gateway)

All endpoints are `GET /api/live/<name>`, return JSON, have only allowlisted fields, and send `Cache-Control: public, max-age=5, s-maxage=10, stale-while-revalidate=30, stale-if-error=600`.

- `cluster`: `{ nodes:[{name, ready, arch}], cpu:{used, total}, mem:{usedGB, totalGB}, namespaces:[{name, note, pods:[{name, phase, ready, restarts, ageSec, image, cpuM, cpuReqM, memMi, memLimMi}]}], events:[{ts, reason, object, message}], updated }`
- `delivery`: `{ lastDeployTs, deploys30d, medianCommitToLiveMin, blocked30d, argo:{app, sync, health, revision}, sbom:{packages, highOrCritical}, runs:[{sha, message, ts, stages:[{name, seconds, result}], result}] }`
- `traffic`: `{ p95Ms, p99Ms, rpm:[30 numbers], errorRatePct, budget:{sloPct, usedMin, totalMin}, recent:[{ts, method, path, status, ms, colo}] }`
- `data`: `{ pool:{size, busy, idle}, tps:[30 numbers], cacheHitPct, sizeMB, queries:[{shape, meanMs, calls}] }`
- `terminal`: `POST /api/live/terminal {cmd}`. The server matches `cmd` exactly against the allowlist and renders the output from cached data. Arbitrary input is never executed.
- `chaos`: `POST /api/live/chaos` with a Turnstile token. Deletes one random pod in `sandbox` only, behind a global lock of one run every 10 minutes (stored in Postgres or a Lease). Returns progress via polling `cluster`.
- `health`: `{status, version, podsReady}`.

The frontend adapter order is **live, then the last good snapshot** (`/snapshot.json`, refreshed by CI or a CronJob), **then mock**. The page always says which one it is showing.

## Gateway security model

- Its ServiceAccount has a ClusterRole with `get, list, watch` on pods, nodes, events and deployments only, plus `delete` on pods **in namespace `sandbox` only** (a separate Role).
- It talks to Prometheus, Argo CD (a read-only account token, stored as a SealedSecret), Postgres (a read-only role on `pg_stat_*` views) and the GitHub API (no token needed for a public repo, otherwise a fine-grained read-only one).
- Responses are built from structs with explicit fields. No passthrough of upstream JSON. It strips IPs, hostnames, env vars, secrets and log lines. Unit tests cover the sanitisers; this is the most security-sensitive code.
- An in-memory cache with a 5 to 10 second TTL plus singleflight, so a traffic spike reaches the cluster at most once per TTL per endpoint.
- Limits: Cloudflare rate limiting rules on `/api/*`, Turnstile on chaos, a request body cap and timeouts in the gateway. It runs non-root on a read-only root filesystem, with a NetworkPolicy allowing only the egress it needs.
- The sandbox namespace has a ResourceQuota (CPU 100m, memory 128Mi, 5 pods) and a default-deny NetworkPolicy.

## Resource budget (CPU requests are the binding constraint)

Measured in December 2026: about three quarters of the node's CPU is requested, while real use is a fraction of that.

| Change | CPU request | Memory request |
|---|---|---|
| Retire `demo` namespace (phase 7) | -310m | -800Mi |
| Remove or replace Promtail (phase 1) | -25m | -64Mi |
| Right-size defaults (coredns, metrics-server, grafana, prometheus sidecars) to measured use | about -300m | small |
| site, 2x nginx | +20m | +32Mi |
| gateway, 2x | +40m | +64Mi |
| Postgres + PgBouncer | +60m | +256Mi |
| sandbox quota | +100m (max) | +128Mi |
| cloudflared | +20m | +32Mi |
| Alertmanager + log agent (Alloy or a fixed Promtail) | +60m | +160Mi |

The target is to stay at or under 1500m requests with 25% headroom. Publish the real numbers on `/platform`.

## Claims to make true before launch

The copy in the prototype describes the target platform. Each row must be true, or the copy changed, before phase 7 cutover.

| Claim on the site | Made true in |
|---|---|
| Terraform builds the network, subnet and machine; rebuildable from Git | 4 (new backend) |
| Namespaces have their own quotas, limits and network rules | 4 (site namespaces), 6 (all) |
| Push to main builds arm64, scans, signs, publishes; Argo CD rolls it | 4 |
| Nobody logs into the server; no cloud keys in the pipeline | 4 (OIDC and keyless signing). SSH stays for break-glass only |
| Cloudflare Tunnel, no inbound ports | 4 (tunnel), 7 (close 80 and 443 in the OCI security list) |
| Bad requests dropped at the edge | 4 and 7 (WAF and rate limit rules) |
| A failing scan never deploys | 4 |
| Every pod scraped for metrics **and logs** | 1 and 6 |
| OOM alert fires, pod replaced, short write-up | 6 |
| Fits in Oracle's free tier; about $80 a month on AWS | 7 (verify the AWS price and date it) |
| Live KPIs, console data, footer SHA | 5 |
| "SOC 2 Type II and ISO 27001 environments", "reply within one working day", service timelines | Before 7 |

## Cloudflare

The target:
- A tunnel, with no origin ports open.
- Cache rules for static assets (immutable, hashed) and `/api/live/*` (10s).
- Rate limiting on `/api/*`, and Turnstile on chaos.
- Security headers: CSP, HSTS and so on.
- Argo CD and Grafana UIs behind Cloudflare Access instead of public login pages.

Manage it with Terraform in `infra/terraform/cloudflare` where practical.
