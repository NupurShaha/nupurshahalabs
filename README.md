# nupurshahalabs

This is the code behind [nupurshahalabs.work](https://nupurshahalabs.work), my DevOps and SRE
consulting site, along with the small platform it runs on.

I wanted the site to run the way I'd set things up for a client, so everything here is real and
running. It's a single ARM VM on Oracle Cloud's free tier with k3s on it. Cloudflare Tunnel brings
traffic in, so the machine has no open inbound ports. Nothing gets deployed by hand: GitHub Actions
builds and signs the images, and Argo CD syncs whatever is on `main`.

The console on the home page shows the cluster as it is right now: pods, recent deploys, traffic
and database stats. There's also a button that deletes one of the demo pods so you can watch
Kubernetes bring it back.

## What's in here

```
apps/web/        The site. Astro, built to static files and served by unprivileged nginx
apps/gateway/    Go service behind /api/live/*, the only backend the browser talks to
apps/pgbouncer/  PgBouncer image (there's no official one)
deploy/          Kustomize manifests and Argo CD applications
docs/adr/        Why things are the way they are
docs/runbooks/   How to deploy, roll back, rotate the tunnel token and so on
scripts/         Helpers for sealing secrets with kubeseal
```

## How a change gets to production

1. A push to any branch runs lint, type checks and tests, then builds the image and scans it with
   Trivy. A HIGH or CRITICAL finding that has a fix fails the build.
2. On `main` the image is pushed to GHCR, scanned again by digest, signed with cosign (keyless,
   using the workflow's GitHub OIDC identity) and gets an SBOM attestation.
3. The workflow commits the new digest to `deploy/`, and Argo CD rolls it out.
4. In the namespaces I build images for (`site`, `gateway`, `sandbox`), Sigstore's
   policy-controller only admits images signed by this repo's workflows on `main`. Postgres uses
   the official image, pinned by digest.

The details are in [docs/adr](docs/adr/README.md).

## The gateway

The gateway is the one part of this that takes input from strangers and also holds credentials,
so I've kept it small and boring. Every response is built from typed structs, never passed
through from upstream. Strings get sanitized before they leave. The "terminal" in the console only
matches a fixed list of commands and never runs anything. The delete button needs a Turnstile
check, takes a global lock in Postgres, and can only touch pods in the `sandbox` namespace. The
full threat model is in [ADR 0004](docs/adr/0004-gateway-threat-model.md).

## Running it locally

The site needs Node 26 (see `apps/web/.nvmrc`):

```bash
cd apps/web
npm ci
npm run dev
```

`npm run ci` runs the same checks as CI: lint, format, type check and build. Brand details,
contact info and feature flags are in `apps/web/src/site.config.ts`, and all the copy lives in
`apps/web/src/content/`.

To build and run the container the way the cluster runs it:

```bash
cd apps/web
docker buildx build --platform linux/arm64 -t nupurshahalabs-web:dev --load .
docker run --rm --read-only --tmpfs /tmp -p 8080:8080 nupurshahalabs-web:dev
```

The gateway is plain Go 1.27. From `apps/gateway`, run `go vet ./...` and `go test ./...`.

## Security

If you find a problem, please email me. The address is in
[security.txt](https://nupurshahalabs.work/.well-known/security.txt).

## License

All rights reserved. The code is public so you can read it, not so you can reuse it.
