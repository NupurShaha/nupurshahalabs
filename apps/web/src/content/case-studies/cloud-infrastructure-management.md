---
code: UC-03
title: AWS and GCP cloud infrastructure management
summary: >-
  Design, build and day-to-day running of AWS and GCP infrastructure for SaaS, fintech and
  compliance products: Kubernetes, Terraform, CI/CD, observability and production operations.
seoTitle: AWS and GCP Infrastructure Management for SaaS
description: >-
  Design, build and day-to-day running of AWS and GCP infrastructure for SaaS teams: Kubernetes on
  GKE and EKS, Terraform, CI/CD, observability and on-call.
tags: [Kubernetes, CI/CD, Observability, Networking]
stack:
  - AWS and Google Cloud (GCP)
  - Kubernetes, GKE and EKS
  - Terraform and Pulumi
  - GitHub Actions, Jenkins, Argo CD, Cloud Build
  - OpenTelemetry, Prometheus, Grafana, Loki, Thanos
  - Cloudflare, Twingate, site-to-site VPN
  - Temporal, Step Functions, Pub/Sub
outcome: >-
  One person who can own the whole path from a commit to production: environments that are
  reproducible, deploys that are routine, alerts that mean something and costs that make sense.
proof: { label: See a platform built end to end, href: /platform }
icon: platform
showCredentials: true
related: [security-audit-readiness]
order: 3
---

## When teams bring me in

A product is growing faster than its infrastructure, nobody owns the cloud end to end, or a team
wants one senior engineer who can run AWS or GCP for them. I have run production for multiple SaaS
products, including fintech and security and compliance web applications, serving workloads built
with Python, Go, Java, Node.js, React, Ruby on Rails and Grails.

## Cloud platforms and Kubernetes

- AWS and Google Cloud, including multi-account and multi-project setups.
- Kubernetes on GKE and EKS, Helm charts, autoscaling and cluster upgrades.
- Container images on Amazon ECR and Artifact Registry, with base image and dependency policies.
- Separate environments for dev, QA, UAT, staging and production, kept consistent through code.
- Infrastructure for agentic AI applications, from model access and queues to scaling and secrets.

## Infrastructure as code

- Terraform and Pulumi for networks, clusters, databases, IAM and DNS.
- Reusable modules, remote state, plan reviews in pull requests and drift checks.

## CI/CD and GitOps

- Pipelines on GitHub Actions, Jenkins and Google Cloud Build, with Argo CD for GitOps delivery.
- Keyless deploys through OIDC, image scanning and promotion across environments.
- A full CI/CD pipeline for desktop application builds on GitHub Actions.
- CI migrations for cost and speed, such as CircleCI to GitHub Actions.

## Observability, monitoring and alerting

- Metrics, logs and traces with OpenTelemetry, Prometheus, Grafana, Loki and Thanos.
- Exporters, including blackbox probes for uptime, and Alertmanager routing.
- Alerts delivered to Zenduty, Slack, email and phone, tuned so on-call stays sane.

## Networking and access

- VPC design, proxy VPCs and AWS site-to-site VPN to partner and customer networks.
- Cloudflare for DNS, WAF and tunnels, and Twingate for private access to internal systems.

## Data pipelines and workflows

- Event pipelines for high-volume metrics: Pub/Sub into Cloud Batch and Apache Beam jobs, with
  processing split across AWS Lambda and Cloud Run.
- Workflow orchestration with Temporal and AWS Step Functions state machines.

## Automation and developer platforms

- Scheduled startup and shutdown of staging environments to cut idle spend.
- Automated refresh of production data into staging, with sensitive fields handled safely.
- Internal developer platforms where engineers deploy services, manage secrets, check databases
  and configuration, and request access through an approval flow with role-based access control.

## Production operations and reliability

- Troubleshooting live incidents across application, database, network and cloud layers.
- Root cause write-ups and reliability fixes so the same incident does not come back.
- Cost reviews and tool migrations that lower the monthly bill without losing coverage.
