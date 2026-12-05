---
code: CS-05
title: Keyless CI/CD and delivery modernization
summary: >-
  Moved pipelines to GitHub Actions with OIDC federation to AWS and Azure, so no static cloud keys
  live in CI, and replaced a manual build server with Cloud Build.
tags: [CI/CD, Security, Kubernetes]
stack:
  - GitHub Actions with OIDC to AWS and Azure
  - Jenkins
  - Google Cloud Build
  - Helm
  - Argo CD
outcome: "[[METRIC: build time, deploy frequency, static keys removed]]"
proof: { label: See this site's own pipeline, href: "/#build" }
icon: pipeline
order: 4
---

## Context

Many services shipped through many pipelines: backend services, React frontends, Kubernetes
manifests and desktop applications, promoted through dev, QA, UAT and production.

## Problem

[[FILL: what was wrong with delivery before, for example long-lived keys or manual builds]]

## Constraints

- Several clouds, each with its own way of granting CI access.
- Releases had to keep moving through four environments while the pipelines changed.

## What I did

- Set up GitHub Actions with OIDC federation to AWS and Azure, so no static cloud keys live in CI.
- Built pipelines for backend services, React apps, Kubernetes manifests and desktop applications.
- Maintained Jenkins pipelines where they still made sense.
- Replaced a manual build server workflow with Google Cloud Build.
- Promoted releases across dev, QA, UAT and production with Helm and Argo CD.

## What I'd do differently

[[FILL: one honest trade-off or decision you would change]]
