---
title: Moving from MySQL to PostgreSQL with live replication
seoTitle: MySQL to PostgreSQL Migration with Live Replication
description: >-
  How to move a production MySQL database to PostgreSQL with continuous replication, so the
  cutover is a short switch with a tested way back.
useCase: production-database-migrations
queryCluster: zero downtime MySQL to PostgreSQL migration, production database migration
draft: true
---

Pilot guide. Outline only: each section lists what the owner supplies. Nothing here is published
until the owner has filled it in and approved it.

## Why the engine had to change

[[FILL: the situation, without naming the client: why MySQL no longer fit, data size, traffic.]]

## Choosing the replication approach

[[FILL: the tool used for continuous replication, why it was chosen, and what was ruled out.]]

## Schema and type differences that bit

[[FILL: two or three real differences (types, collations, defaults, sequences) and how each was
handled.]]

## The dry run on a copy of production

[[FILL: how the copy was made, what the dry run found, how long it took.]]

## Cutover runbook

[[FILL: the checkpoints, the go and no-go criteria, who was on the call, and the rollback path.]]

## Validation

[[FILL: row counts, checksums and application checks that were run, before and after.]]

## What I would do differently

[[FILL: one honest lesson.]]

## Result

[[METRIC: write downtime during cutover]] and [[METRIC: rows or size moved]], if they can be
shared.
