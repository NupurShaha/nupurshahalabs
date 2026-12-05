---
code: UC-01
title: Production database migrations and upgrades
summary: >-
  Planning and running production database migrations, major upgrades and routine operations
  with data integrity first, minimal downtime, tested cutovers and a rollback path at every step.
seoTitle: PostgreSQL and MySQL Production Migrations
description: >-
  Production database migrations and major upgrades for PostgreSQL, MySQL, MariaDB, MongoDB and
  Redis, with validated data and a rollback path tested in advance.
tags: [Data, Kubernetes]
stack:
  - PostgreSQL and PgBouncer
  - MySQL and MariaDB
  - MongoDB
  - Cassandra
  - Redis and Memcached
  - Elasticsearch
  - Amazon RDS and Cloud SQL
outcome: >-
  Migrations and upgrades that finish inside the agreed window, with validated data, a tested way
  back and a database team that can repeat the runbook.
proof: { label: Talk through your migration, href: /contact }
icon: data
related: [fractional-devops-retainer]
order: 1
---

## When teams bring me in

A database is several major versions behind, an engine has to change, or the data has outgrown
the setup it started on. The work has to happen in production, under real traffic, without losing
a row.

## What I cover

- **Migrations between engines and platforms**, such as MySQL to PostgreSQL with live, continuous
  replication so the cutover is a short switch rather than a long outage.
- **Major-version upgrades**, for example MariaDB 10.0 to 11.8, Cassandra 3 to 5 and Redis 4 to 7,
  planned per environment and per client change window.
- **Cutover planning**: a runbook with checkpoints, go and no-go criteria, and a rollback path
  tested before the night it is needed.
- **Validation**: row counts, checksums and application checks before and after the switch.
- **Routine operations**: patching, maintenance windows, backups and restore tests, index and
  vacuum work, and connection pooling.
- **Large data cleanups and purges**, run in batches against PostgreSQL and MongoDB so production
  stays responsive while millions of rows move or go.

## How I work

I start with a dry run on a copy of production, agree the downtime budget with you, and keep you
updated through the cutover. Afterwards you get the runbook, the validation results and notes on
anything to watch in the following weeks.
