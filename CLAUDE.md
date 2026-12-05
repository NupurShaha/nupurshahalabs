# Working in this repository

This repo is the new consulting site for nupurshahalabs.work and the platform it runs on. It is
**public**: everything committed here can be read by anyone.

## Start every session here

1. Read the private status file and the brief for the current phase. Until they move here, they
   live in the legacy repo next to this one: `../devops-platform-demo/redesign/STATUS.md` and
   `../devops-platform-demo/redesign/phases/`. **One phase per chat session.**
2. Read only what the brief lists. Public copies of the design and architecture are in
   `docs/redesign/`; the private copies win where they differ.
3. Before ending, update STATUS.md (phase state, new facts, decisions, open questions).

## Ground rules

- **Never commit or push unless the owner says so in the chat.** Use feature branches.
- **Git identity:** this repo has a repo-local personal noreply identity for `NupurShaha`. Never
  change it, and never commit with any other name or email. Push only when `gh auth status`
  shows `NupurShaha` as active, using
  `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push ...`.
- **Public repo:** no IPs, OCIDs, emails other than the public contact address, hostnames of the
  live node, secrets, or details about the live system's current weaknesses. Private notes go in
  `docs/private/` (gitignored).
- **Cloud spend:** never create billable resources. Ask before creating anything, even free-tier
  items.
- **Ask before any outward or live change:** the server, cloud consoles, Cloudflare, DNS, GitHub
  settings, pushes and deletions. Read-only checks are fine.
- **Copy rules:** US English, light theme only, no em or en dashes (the content schemas reject
  them), humanized and professional, no CKA mention, never mention employers or personal
  circumstances, and no invented numbers (use `[[METRIC: ...]]`).
- **Configurability:** brand, contact and flags live in `apps/web/src/site.config.ts`; all copy
  lives in `apps/web/src/content/`. Components never hard-code copy.
- **Motion and design:** follow `docs/redesign/DESIGN.md`, and load the `emil:animate` and
  `emil:choreograph` skills before motion work.
- Verify current versions of tools, images, actions and APIs before using them.

## Checks

From `apps/web`: `npm run ci` runs lint, format check, type check and build. The image must build
with `docker buildx build --platform linux/arm64`.

From `apps/gateway` (Go; no local toolchain needed, the `golang` image works): `gofmt -l .`,
`go vet ./...` and `go test ./...`. The gateway is the most security-sensitive code here: every
sanitiser has tests, and a change to it needs a security review (docs/adr/0004).

## Delivery

`.github/workflows/web.yml` builds, scans (Trivy), signs (cosign keyless) and publishes to GHCR,
then commits the new digest to `deploy/apps/site/kustomization.yaml`; `gateway.yml` and
`pgbouncer.yml` do the same for `deploy/apps/gateway`, `sandbox` and `data`. Argo CD deploys from
`deploy/argocd`. Never edit that digest by hand and never apply manifests with kubectl, except the
one-time bootstrap. Decisions are in `docs/adr/`, procedures in `docs/runbooks/`.
