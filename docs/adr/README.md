# Architecture decision records

| ADR | Decision |
|---|---|
| [0001](0001-delivery-pipeline.md) | One GitHub Actions workflow builds, scans, signs and publishes; CI commits the digest and Argo CD deploys |
| [0002](0002-image-admission.md) | Sigstore policy-controller admits only signed images in the site namespace |
| [0003](0003-cloudflare-tunnel.md) | Traffic reaches the cluster only through an outbound Cloudflare Tunnel |
| [0004](0004-gateway-threat-model.md) | Threat model for the live data gateway, and the mitigations it is built to |
| [0005](0005-live-data-plane.md) | Live data plane: Go gateway, Postgres with PgBouncer, sandbox, request log without IPs |
