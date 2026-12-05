# 0005: The live data plane: gateway, Postgres and sandbox

Status: accepted, December 2026

## Context

The console on the home page must show real data from the cluster: pods, deploys, traffic and
database stats, plus one safe write action. The node has 2 CPUs and its CPU requests were at
1550m of 2000m, so every new piece must be small. The threat model is in ADR 0004.

## Decisions

| Question | Decision | Why |
|---|---|---|
| How `/api` reaches the gateway | A second route in the Cloudflare Tunnel: `/api/*` goes to the gateway Service, everything else to nginx | No extra hop, nginx needs no egress, no change to the k3s Traefik release |
| Where traffic numbers come from | nginx writes one JSON line per request with **no client IP and no user agent**. The gateway reads the web pods' log through the Kubernetes API and stores each request in Postgres. Its own API requests are stored the same way | One source for requests per minute, p95 and p99, 5xx rate, the request log and a 30-day error budget. Prometheus keeps only 7 days |
| Argo CD data | Read Application objects from the Kubernetes API (`get` on named Applications) | No Argo CD account or token, and no change to the Argo CD Helm release |
| Postgres | A plain StatefulSet: official `postgres:18.7-alpine3.24` by digest, one replica, 2Gi `local-path` volume, `pg_stat_statements` on, utility statements not tracked | An operator would cost more CPU than the database. Backups come in phase 6 |
| Pooling | PgBouncer 1.26.1 in transaction mode, built here from the Alpine package, scanned and signed | There is no official image |
| Roles | `site_app` owns the site's tables; `site_stats` is read-only (`pg_read_all_stats`, `default_transaction_read_only`) and may read PgBouncer's `SHOW` commands | Least privilege for each use |
| Two gateway replicas | Coordination through two rows in Postgres: a leader lease (log ingestion, GitHub sync, stats sampling, snapshot, pruning) and the global chaos lock | A Kubernetes Lease would need write rights on the API; the database is already there |
| Snapshot | Every 10 minutes the leader writes its last good data into ConfigMap `site/live-snapshot`, which nginx serves as `/snapshot.json` | Works while the gateway is down, no extra pod, and no deploy commits that would inflate "deploys in 30 days" |
| GitHub | No token; the leader calls the API every 10 minutes and keeps finished runs in Postgres | The repository is public; no secret to manage |
| SBOM figures | The package count comes from the signed SPDX attestation on GHCR; "fixable high or critical" is 0 by construction, since the pipeline blocks those and only signed images are admitted | No second scan at runtime |
| Sandbox | A tiny Go app (`apps/gateway/cmd/sandbox`), 3 replicas, quota 100m CPU, 128Mi, 5 pods, no network | Signed like everything else, about 5Mi each |
| Admission | `gateway` and `sandbox` are under the signed-image policy. `data` is not, because the official Postgres image is not signed by this repository | Accepted; the image is pinned by digest |

## Resource budget

| Component | CPU request | Memory request |
|---|---|---|
| gateway, 2 x 15m / 32Mi | 30m | 64Mi |
| Postgres | 30m | 128Mi |
| PgBouncer | 10m | 16Mi |
| sandbox, 3 x 5m / 16Mi | 15m | 48Mi |
| **Total** | **+85m** | **+256Mi** |

Node requests go from 1550m to about 1635m of 2000m (82%), and back under the 1500m target once
the legacy app is retired.

## Consequences

- p95 and p99 are origin times (nginx and the gateway), not edge times.
- The error budget counts minutes with more than 1% 5xx in the origin log; a full outage where
  nothing is logged is not counted until the external probe arrives (phase 6).
- Changing the database passwords needs the roles changed too: Postgres reads them only when
  the volume is first initialised (docs/runbooks/live-data.md).
