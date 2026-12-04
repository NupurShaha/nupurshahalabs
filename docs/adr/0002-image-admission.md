# 0002: Admit only signed images in the site namespace

Status: accepted, December 2026

## Context

Signing in CI only helps if the cluster refuses what is not signed. The node has 2 CPUs and most
of its CPU requests are already taken, so the admission controller must be small.

## Options

| Option | Footprint | Notes |
|---|---|---|
| Kyverno | 4 controllers, a few hundred millicores requested by default | Full policy engine; far more than needed here |
| Sigstore policy-controller | 1 webhook pod | Does one thing: verifies cosign signatures and attestations |
| Verify in CI only | none | The cluster would still run an unsigned image if one were applied by hand |

## Decision

Sigstore policy-controller, Helm chart 0.10.8 (policy-controller v0.13.1, image pinned by digest
in the chart), one replica, requesting 25m CPU and 64Mi memory.

- It only acts in namespaces labelled `policy.sigstore.dev/include: "true"`; today that is `site`.
- `ClusterImagePolicy/nupurshahalabs-signed` accepts images under `ghcr.io/nupurshaha/` signed
  keyless by `.github/workflows/web.yml` on `refs/heads/main`, with the GitHub Actions OIDC
  issuer. Any image in `site` that matches no policy is denied.
- The workflow signs in cosign's legacy signature format (`--new-bundle-format=false`), which
  v0.13.1 reads by default. Move to the Sigstore bundle format when the chart ships a newer
  policy-controller.

## Consequences

- The webhook fails closed. If its pod is down, existing site pods keep running but new ones
  cannot start until it is back. Acceptable on one node; revisit if the site gets more replicas.
- The PDB the chart ships is disabled, because a minimum of 1 with a single replica would block
  every node drain.
