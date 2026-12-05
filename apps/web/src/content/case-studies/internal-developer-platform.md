---
code: CS-03
title: A self-service portal so developers stop waiting on DevOps
summary: >-
  Built an internal developer platform where developers trigger deployments and releases, check
  database metrics and Kubernetes job status, and manage secrets, all behind role-based access.
tags: [Kubernetes, CI/CD, Security]
stack:
  - Kubernetes
  - CI/CD pipelines
  - Role-based access control
  - Secrets portal
outcome: "[[METRIC: DevOps tickets reduced, deploys per week, time to deploy]]"
proof: { label: Talk through your setup, href: /contact }
icon: portal
order: 3
---

## Context

Developers depended on the DevOps team for routine tasks: shipping a release, checking how a
database was doing, seeing why a Kubernetes job failed, or updating a secret.

## Problem

[[FILL: how long developers waited, or how much DevOps time these requests took]]

## Constraints

- Self-service could not weaken production access controls.
- Secrets had to stay in a managed place, never in chat or tickets.

## What I did

- Built a portal where developers trigger deployments and releases themselves.
- Added views for database-level metrics and Kubernetes job status.
- Added secrets management through a secrets portal.
- Put role-based access control around every action.

## What I'd do differently

[[FILL: one honest trade-off or decision you would change]]
