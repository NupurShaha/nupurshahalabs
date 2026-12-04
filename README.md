# nupurshahalabs

Source for [nupurshahalabs.work](https://nupurshahalabs.work): a DevOps, SRE and cloud consulting
site, and the platform it runs on. The site is the proof. It runs on a single ARM machine on Oracle
Cloud, delivered through GitOps, and shows its own cluster in a read-only console.

This repository is being built in phases. Today it holds the site foundation; the pipeline,
GitOps manifests, the telemetry gateway and the infrastructure code arrive in later phases.

## Layout

```
apps/web/        Astro site (static output, served by unprivileged nginx)
docs/redesign/   Design spec, target architecture and the approved prototype
.github/         CI
```

Planned: `apps/gateway/` (Go), `deploy/` (Argo CD and Kustomize), `infra/terraform/`,
`docs/adr/` and `docs/runbooks/`.

## Working on the site

Requires Node 26 (see `apps/web/.nvmrc`).

```bash
cd apps/web
npm ci
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run build` | Static build into `dist/` |
| `npm run ci` | Lint, format check, type check and build, as CI runs them |

Brand, contact details and feature flags live in `apps/web/src/site.config.ts`. All copy lives in
`apps/web/src/content/`. Components never hard-code either, so editing the brand or a service only
touches those files.

## Container image

```bash
cd apps/web
docker buildx build --platform linux/arm64 \
  --build-arg GIT_SHA="$(git rev-parse HEAD)" \
  --build-arg BUILD_TIME="$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  -t nupurshahalabs-web:dev --load .
docker run --rm --read-only --tmpfs /tmp -p 8080:8080 nupurshahalabs-web:dev
```

The image runs nginx as a non-root user on port 8080, works with a read-only root filesystem, and
serves `/healthz` for probes.

## License

All rights reserved. The code is public so it can be read and reviewed, not reused.
