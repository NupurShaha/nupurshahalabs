---
code: CS-01
title: Owning production for a multi-tenant enterprise SaaS
summary: >-
  Primary owner of the cloud behind a B2B SaaS platform for large enterprise clients, across
  multi-tenant and single-tenant deployments, under SOC 2 Type II and ISO 27001.
tags: [Kubernetes, CI/CD, Data, Security]
stack:
  - GKE
  - Compute Engine managed instance groups and Cloud Load Balancing
  - Terraform
  - Argo CD
  - Cloud Armor
  - PostgreSQL and PgBouncer
  - MariaDB
  - Cassandra
  - Redis and Memcached
  - Elasticsearch
outcome: "[[METRIC: uptime, incidents per quarter, audit results]]"
proof: { label: See how this site is built and run, href: /platform }
icon: platform
order: 1
---

## Context

A B2B SaaS platform serving large enterprise clients. Some clients shared a multi-tenant
deployment and others ran in their own single-tenant environments. The business sold into
enterprise security reviews, so SOC 2 Type II and ISO 27001 controls applied to everything in
production.

## Problem

[[FILL: what was hard or broken when you took ownership, in one or two sentences]]

## Constraints

- Enterprise clients with their own security teams and change windows.
- Audit evidence had to exist for every control, not just the control itself.
- A self-managed data tier, so backups, upgrades and tuning were ours to run.

## What I did

- Ran GKE clusters alongside VM-based estates built on managed instance groups and load balancers.
- Maintained a Terraform monorepo of about 20 modules for the production platform.
- Delivered through Argo CD, so production changes came from Git.
- Ran Cloud Armor as the WAF, including alert triage, rules and blocking.
- Operated a self-managed data tier: PostgreSQL with PgBouncer, MariaDB, Cassandra, Redis,
  Memcached and Elasticsearch.
- Produced the evidence for SOC 2 Type II and ISO 27001 audits.

## What I'd do differently

[[FILL: one honest trade-off or decision you would change]]
