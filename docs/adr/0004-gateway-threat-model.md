# 0004: Threat model for the live data gateway

Status: accepted, December 2026

## Context

The home page console shows the running platform: pods, deploys, traffic and database stats. It
also has one write action, "Delete a demo pod". All of it comes through one small Go service, the
gateway (`apps/gateway`). It is the only part of the platform that takes input from strangers
and also holds credentials to the cluster and the database, so it is the most sensitive code in
this repository. This record lists what can go wrong and what the build does about each risk.
The gateway is built to these mitigations, and its tests check them.

## What we protect

1. The cluster: no visitor may change anything except deleting one pod in `sandbox`.
2. Secrets and internals: credentials, environment variables, IPs, internal hostnames, log
   contents and visitors' personal data must never leave through the API.
3. Capacity: the node has 2 CPUs. Visitor traffic must not turn into cluster or database load.
4. The page itself: nothing a visitor sends may appear on the page for other visitors, except
   in fixed, harmless forms.

## Trust boundaries

```
Visitor ─► Cloudflare (rate limit, cache, Turnstile) ─► tunnel ─► gateway ─► Kubernetes API
                                                                    ├─► PgBouncer ─► Postgres
                                                                    ├─► GitHub API (public)
                                                                    ├─► GHCR (public SBOM)
                                                                    └─► Turnstile siteverify
```

Only `/api/*` is routed to the gateway. Its metrics and probe port is not routed through the
tunnel and only Prometheus may reach it.

## Threats and mitigations

### Abuse of the write action (chaos)

| Threat | Mitigation |
|---|---|
| Bots delete pods in a loop | Turnstile token checked server side (`success`, expected hostname, action `chaos`) before anything else happens |
| Many people press it at once | One global lock row in Postgres: `UPDATE ... WHERE next_allowed <= now()` is atomic, so only one run per 10 minutes across all gateway replicas. The lock is checked before Turnstile is called |
| Postgres is down | Chaos fails closed: no lock, no delete |
| The delete reaches something other than a demo pod | RBAC: `delete pods` exists only as a Role in namespace `sandbox`. The gateway also picks the pod from its own list of `sandbox` pods and deletes with a UID precondition. The request body carries no pod name |
| Deleting pods starves the node | `sandbox` has a ResourceQuota (100m CPU, 128Mi, 5 pods) and a LimitRange, and default-deny networking |

### Data leakage

| Threat | Mitigation |
|---|---|
| Upstream JSON passed through (env vars, annotations, node IPs, tokens) | Every response is built from Go structs with explicit fields. Nothing is copied from upstream JSON. Pod specs are decoded into structs that do not even have fields for env, args or volumes |
| Internal names in strings | Pod names, images and event messages go through sanitisers: allowed characters only, length caps, IPs and hostnames redacted, image registry prefixes and digests removed |
| Visitors' personal data | nginx's access log format has no client IP and no user agent at all, so they never reach logs or the database. The gateway records its own API requests the same way. The edge city comes from the CF-Ray suffix and must match `^[A-Z]{3}$` |
| Query strings with tokens or emails | Paths are stored without the query string |
| Defacement through the request log (a visitor requests `/some-insult` and it shows on the page) | A path is shown only when the response was 2xx or 304, which means the page exists on this site. Every other status, redirects included, is shown as a fixed placeholder: nginx redirects any path with a trailing slash, so a 301 proves nothing. The gateway records the path of the route it matched, never the raw URL |
| SQL text from pg_stat_statements | Only normalised statements (`$1` parameters) from the application role are shown, whitespace collapsed and length capped |
| Error details | Errors are logged server side; visitors get a fixed message and a status code |
| The snapshot file | Written from the same sanitised structs as the live API |

### Visibility

The gateway can only read namespaces that belong to this site: `site`, `tunnel`, `gateway`, `data`
and `sandbox`, through a Role in each. Cluster-wide it can only `get` and `list` nodes and read node
metrics, and `get` named Argo CD Applications. It cannot read Secrets anywhere, and cannot read pods
in other namespaces.

### Resource exhaustion

| Threat | Mitigation |
|---|---|
| A traffic spike becomes cluster load | Cloudflare caches `GET /api/live/*` for 10 seconds (`s-maxage=10`). Behind that, the gateway caches each endpoint for 5 seconds with singleflight, so concurrent requests share one upstream call. Per endpoint, upstream sees at most one call per TTL per replica |
| Cloudflare cache bypass (query strings, POSTs) | Query strings are ignored by the gateway, so they cannot create new cache keys there. POSTs are rate limited at Cloudflare and by a global token bucket in the gateway |
| Slow or huge requests | `http.Server` timeouts (read header 2 s, read 5 s, write 10 s, idle 60 s), a 2 KB body cap, header size cap, JSON decoding with unknown fields rejected |
| Slow upstreams | Every upstream call has a context timeout. On failure the last good value is served with `status: degraded` |
| The GitHub rate limit (60 an hour, no token) | Only the leader replica calls GitHub, every 5 minutes. Finished runs are stored in Postgres and never fetched again |
| Database growth | The leader deletes request rows older than 35 days every hour, and every minute trims the request log to its newest `REQUEST_ROWS_MAX` rows (default 1.5 million, about 400 MB), so a flood of page views cannot fill the 2 Gi volume |
| Gateway memory | Limits on the container, bounded caches (fixed set of keys), bounded log reads per poll |

### Terminal

| Threat | Mitigation |
|---|---|
| Command injection | Input is never executed. It is trimmed, spaces are collapsed, it is capped at 120 characters and matched exactly against a fixed allowlist. Output is rendered from cached, sanitised data |
| Reflected text | The only reflected part is the first word of an unknown command, capped at 24 characters, limited to safe characters, and rendered with `textContent` on the page |

### The gateway itself

| Threat | Mitigation |
|---|---|
| Container escape or tampering | Distroless static image, non-root, read-only root filesystem, no capabilities, seccomp `RuntimeDefault`, PSA `restricted`, signed image admitted only if signed by this repo's workflow on `main` |
| Lateral movement after a compromise | NetworkPolicy: ingress only from cloudflared and Prometheus; egress only DNS, the Kubernetes API, PgBouncer and HTTPS. The database role it uses owns only the site's own tables; the stats role is read-only |
| Supply chain | Few dependencies (pgx, the Prometheus client, x/sync), versions pinned in `go.sum`, image scanned by Trivy in CI and blocked on HIGH or CRITICAL with a fix |
| Stolen database credentials | Sealed with Sealed Secrets, decrypted only in the cluster. PgBouncer and Postgres accept connections only from the gateway and PgBouncer pods |
| The snapshot write | The gateway can update exactly one ConfigMap (`site/live-snapshot`, by resource name). It cannot create or delete ConfigMaps |

## Accepted risks

- HTTPS egress is open to any address on 443, because the Kubernetes API, GitHub, GHCR and
  Turnstile do not have stable addresses. A compromised gateway could send data out. It holds
  only the two database passwords and its own service account token.
- Request-based error budget: the budget counts minutes with more than 1% 5xx responses in the
  origin log. A full outage where nginx logs nothing is not counted. The external probe in
  phase 6 closes this gap.
- p95 and p99 are measured at the origin (nginx and the gateway), not at the edge. They are
  small numbers because static files are fast; they are real.
- One global lock means one person can use the chaos button and everyone else waits for 10
  minutes. That is the intended limit.

- The `data` namespace is not under the signed-image policy. Postgres is the upstream image,
  pinned by digest, and this repo cannot sign it. PgBouncer is signed by its workflow but shares
  the namespace.
- Inside the cluster the gateway talks to PgBouncer and PgBouncer to Postgres without TLS.
  NetworkPolicies allow only those two hops, and nothing else runs on the pod network that
  could read them.
- The gateway may read logs of every container in `site`. Today that is only nginx; a sidecar
  added there later would be readable too.

## Security review (2026-12-05)

A read-only review of the whole change (gateway code, manifests, nginx, the browser code,
scripts and workflows) found one issue at high confidence, now fixed:

- A visitor could write their own text into the public request log by requesting any path
  ending in a slash, which nginx answers with a 301. Fixed: only 2xx and 304 paths are shown,
  and the gateway records its matched route instead of the raw URL. Both have tests.

Hardening taken from the same review: IPv6 addresses made only of digits are now redacted, and
egress to port 6443 is limited to private addresses. Rejected after checking: XSS in the
console (all data goes in as text), SQL injection (constant queries with parameters), log
forging (nginx escapes JSON and the gateway sanitises again), terminal injection (exact
match, never executed), chaos bypass (Turnstile checked on the server, global lock, UID
precondition, delete right only in `sandbox`), CSRF (JSON content type forces a preflight),
and workflow injection (no untrusted expressions in `run` steps).

## Security audit (2026-12-06)

An audit of the live site and repository found an open redirect in the site's nginx config, now
fixed: a path starting with a backslash, such as `/%5Cevil.com/`, was redirected to
`Location: /\evil.com`, which browsers follow to another site. The three rewrites now only take
paths that start with a letter or digit. The same audit added the request log row cap above and
`/.well-known/security.txt`.

## Consequences

- Every sanitiser and the terminal matcher have unit tests.
- A security review runs on the gateway before it is exposed, and its findings are fixed or
  accepted by the owner and recorded here.
