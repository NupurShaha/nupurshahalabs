# Deploy and roll back the site

## Deploy

Merge to `main`. The `web` workflow builds, scans, signs and commits the new digest to
`deploy/apps/site/kustomization.yaml` (commit message `deploy(site): sha-...`). Argo CD picks it
up within about three minutes, or at once if you press Refresh on the `site` app.

Check it:

```bash
kubectl -n site rollout status deploy/web
kubectl -n site get deploy web -o jsonpath='{.spec.template.spec.containers[0].image}'
```

## Roll back (preferred: revert in Git)

Git is the source of truth and Argo CD self-heals, so roll back in Git:

```bash
git log --oneline -- deploy/apps/site/kustomization.yaml   # find the bad deploy commit
git revert <commit>
git push origin main
```

The revert only touches `deploy/`, so it starts no build. Argo CD rolls back to the previous
digest, which is already signed and verified.

## Roll back (emergency: Argo CD)

`argocd app rollback` refuses to run while automated sync is on. Only if Git is unavailable:

```bash
argocd app set site --sync-policy none
argocd app history site
argocd app rollback site <history-id>
```

Then fix Git and turn automated sync back on
(`argocd app set site --sync-policy automated --self-heal --auto-prune`), or Argo CD stays
out of sync.

## A build is blocked

- **Trivy failed:** the run shows the package and the fixed version. Usually a newer base image
  or the `apk upgrade` in the Dockerfile fixes it. Do not lower the severity to get a green run.
- **Pod rejected by `policy.sigstore.dev`:** the image is not signed by the main workflow, or is
  not on GHCR. Check with:

```bash
cosign verify --new-bundle-format=false \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  --certificate-identity https://github.com/NupurShaha/nupurshahalabs/.github/workflows/web.yml@refs/heads/main \
  ghcr.io/nupurshaha/nupurshahalabs-web@sha256:<digest>
```
