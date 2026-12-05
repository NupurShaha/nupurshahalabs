---
title: CI/CD and GitOps
pitch: Every merge reaches production the same safe way.
bullets:
  - GitHub Actions with OIDC, so no cloud keys live in CI
  - Scans, signing and an SBOM on every image
  - Argo CD deploys from Git, with one-click rollback
timeline: 1 to 3 weeks
proof: { label: See recent pipeline runs, href: "/#inside", tab: delivery }
# Words inside the animated drawing on the card.
drawingLabels:
  push: "push to main"
  build: "Build"
  buildSub: "arm64"
  scan: "Scan"
  scanSub: "Trivy"
  sign: "Sign"
  signSub: "cosign"
  deploy: "Deploy"
  deploySub: "Argo CD"
  done: "synced and healthy"
drawing: cicd
useCase: cloud-infrastructure-management
order: 4
---
