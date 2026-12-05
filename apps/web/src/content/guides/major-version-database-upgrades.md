---
title: Major-version database upgrades in production
description: >-
  Planning major upgrades of MariaDB, Cassandra and Redis in production: per environment, per
  change window, with a rollback path tested first.
useCase: production-database-migrations
queryCluster: MariaDB major version upgrade production, Cassandra 3 to 5 upgrade, Redis 4 to 7
draft: true
---

Outline only. The owner supplies every detail marked below.

## Why several major versions behind is risky

[[FILL: what being behind cost in that setup: support, security fixes, features blocked.]]

## Planning per environment and change window

[[FILL: how the order of environments was decided and how change windows were agreed.]]

## MariaDB 10.0 to 11.8

[[FILL: the path taken (direct or stepped), what broke, what was tested.]]

## Cassandra 3 to 5

[[FILL: rolling upgrade steps, compatibility checks, what to watch.]]

## Redis 4 to 7

[[FILL: data format, client compatibility, failover during the upgrade.]]

## Rollback that was tested, not assumed

[[FILL: how each rollback was rehearsed.]]
