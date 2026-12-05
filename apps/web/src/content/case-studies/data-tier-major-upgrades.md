---
code: CS-02
title: Major-version data-tier upgrades across three enterprise environments
summary: >-
  Planned and ran major-version upgrades of MariaDB, Cassandra, Redis and Memcached in three
  single-tenant enterprise client environments, each with its own cutover and rollback plan.
tags: [Data, Kubernetes]
stack:
  - MariaDB 10.0 to 11.8
  - Cassandra 3 to 5
  - Redis 4 to 7
  - Memcached
outcome: "[[METRIC: downtime per cutover, data loss, final root cause of the post-cutover instability]]"
proof: { label: Talk through an upgrade like this, href: /contact }
icon: data
order: 2
---

## Context

Three single-tenant enterprise client environments, each running its own copy of the data tier.
Several engines were many major versions behind their current releases.

## Problem

[[FILL: what forced the upgrade, for example end of support, security findings or performance]]

## Constraints

- Every environment belonged to a different enterprise client, with its own change window.
- Each step needed a rollback path that had been tested before the cutover.
- Data loss was not acceptable.

## What I did

- Planned the upgrade path for each engine and each client environment.
- Wrote cutover plans with a rollback path for every step.
- Ran the cutovers: MariaDB 10.0 to 11.8, Cassandra 3 to 5, Redis 4 to 7, and Memcached.
- After cutover, investigated intermittent instability driven by disk I/O and put mitigations in
  place.

## What I'd do differently

[[FILL: one honest trade-off or decision you would change]]
