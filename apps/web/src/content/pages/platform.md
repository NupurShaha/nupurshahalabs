---
title: How this site is built and run
description: >-
  The architecture, delivery pipeline, security model, resource budget and cost of the platform
  that serves this site.
heading: How this site is built and run.
lede: >-
  This site runs on a single ARM machine on Oracle Cloud, built the way I would build a platform
  for a paying client. This page is a working draft: numbers marked as planned become measured
  values once the platform is live.
strings:
  draftNote: Draft. Planned values are replaced with measured ones before launch.
  nextStep: Want a platform like this for your team?
---

## The shape

- **Edge:** Cloudflare handles DNS, TLS, the WAF, rate limits and caching. Visitors reach the
  cluster through a Cloudflare Tunnel that the node dials out to, so no inbound ports are open.
- **Machine:** one Ampere A1 virtual machine with 2 OCPU and 12 GB of memory, running K3s as a
  single-node Kubernetes cluster. Terraform builds the network, the subnet and the machine.
- **Site:** this Astro site as static files, served by two unprivileged nginx pods.
- **Gateway:** a small Go service, the only backend the browser talks to. It reads the cluster
  and returns allowlisted fields only.
- **Data:** PostgreSQL behind PgBouncer, kept small.
- **Sandbox:** a few tiny demo pods behind a hard quota, for the one write action on the site.
- **GitOps and observability:** Argo CD deploys from Git. Prometheus, Alertmanager, Grafana and
  Loki watch everything.

## How a change ships

A push to main builds an arm64 image on GitHub Actions, scans it with Trivy, records an SBOM,
signs it with cosign and publishes it to GitHub Container Registry. Argo CD sees the new version
in Git and rolls it out. The pipeline uses short-lived OIDC credentials, so no cloud keys sit in
CI, and a failing scan stops the release.

## Security model

- The gateway's Kubernetes account can get, list and watch pods, nodes, events and deployments.
  Its only write permission is deleting pods in the sandbox namespace.
- Every response is built from explicit fields. No IPs, hostnames, environment variables,
  secrets or raw logs leave the cluster.
- Answers are cached for a few seconds, so a traffic spike reaches the cluster at most once per
  cache window.
- The sandbox has a resource quota and a default-deny network policy.

## Resource budget (planned)

CPU requests are the tightest limit on a 2 OCPU machine, so every workload is sized from measured
use. The target is to stay at or under 1500m of CPU requests, which keeps 25% headroom.

| Workload                   | CPU request | Memory request |
| -------------------------- | ----------- | -------------- |
| Site, 2 nginx pods         | 20m         | 32Mi           |
| Gateway, 2 pods            | 40m         | 64Mi           |
| PostgreSQL and PgBouncer   | 60m         | 256Mi          |
| Sandbox quota (maximum)    | 100m        | 128Mi          |
| Cloudflare Tunnel          | 20m         | 32Mi           |
| Alertmanager and log agent | 60m         | 160Mi          |

## SLOs

[[FILL: the availability and latency objectives this site commits to, set in phase 6]]

## Cost

The whole platform is sized to fit in Oracle Cloud's free tier.
[[METRIC: a dated AWS on-demand price for a comparable machine, checked before launch]]
