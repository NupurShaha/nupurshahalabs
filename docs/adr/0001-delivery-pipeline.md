# 0001: Delivery pipeline and GitOps

Status: accepted, December 2026

## Context

The site runs on a single Arm (arm64) Kubernetes node. Nobody should build on the server or
deploy by hand, and the pipeline must hold no long-lived cloud or registry keys.

## Decision

One workflow, `.github/workflows/web.yml`:

1. **Every branch:** lint, format check, type check and build, then build the arm64 image on a
   native arm64 runner and scan it with Trivy. Any HIGH or CRITICAL finding that has a fix fails
   the run, so a pull request with a vulnerable image cannot pass.
2. **main only:** build arm64 and amd64 and push to GHCR, tagged `sha-<12 chars>`. Scan the
   pushed digest again for both platforms, then sign it with cosign keyless (the workflow's
   GitHub OIDC identity, Fulcio and Rekor), generate an SPDX SBOM with Syft, attach it as a
   signed attestation, and verify the signature.
3. **Deploy:** the workflow commits the new tag and digest to `deploy/apps/site/kustomization.yaml`
   on main. Argo CD notices the commit and rolls the Deployment. That commit is made with the
   workflow's own token, which starts no further workflows.

Argo CD runs app-of-apps from `deploy/argocd`. Two AppProjects limit what Git can do: `bootstrap`
may only create Applications and AppProjects, and `nupurshahalabs` may only deploy into the
site's own namespaces.

## Consequences

- No manual step between a push to main and the preview site.
- Credentials: only the short-lived `GITHUB_TOKEN` and the OIDC token of each run.
- The image is pinned by digest in Git, so the cluster runs exactly what was scanned and signed,
  and rollback is a `git revert`.
- The runtime stage runs `apk upgrade`, because the upstream nginx image lags Alpine's security
  fixes. That makes the amd64 build use QEMU on the arm64 runner (a few seconds). The trade-off is
  that two builds of the same commit can pick up different package versions; the digest in Git
  is what counts.
- `main` has no branch protection, so the CI commit needs no bypass. If protection is added, give
  the workflow a bypass or move the tag bump to a pull request.
