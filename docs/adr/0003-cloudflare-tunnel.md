# 0003: Cloudflare Tunnel in front of the cluster

Status: accepted, December 2026

## Decision

`cloudflared` runs in the `tunnel` namespace as a Deployment with 2 replicas (10m CPU and 32Mi
requested each). The tunnel is remotely managed: the tunnel and its public hostnames are set in
the Cloudflare dashboard, and the cluster only holds the connector token, as a SealedSecret.

The tunnel opens outbound connections to Cloudflare, so the node needs no inbound web ports once
the old site is retired. NetworkPolicies allow cloudflared out only to cluster DNS, the site
Service and Cloudflare's edge on the public internet; nothing may connect in.

## Consequences

- Hostnames, TLS and the domain itself live at Cloudflare, not in the cluster manifests, so a new
  domain or hostname needs no change to anything in `deploy/` (see
  `docs/runbooks/change-domain.md`).
- Rotating the token means sealing a new one and committing it (`docs/runbooks/tunnel.md`).
