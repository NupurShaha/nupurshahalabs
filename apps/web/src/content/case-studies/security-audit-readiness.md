---
code: UC-02
title: SOC 2 and ISO 27001 infrastructure readiness
summary: >-
  Technical controls and evidence for SOC 2 Type II and ISO 27001: least-privilege access, network
  segmentation, audit logging, encryption, secrets, backups and recovery, built to hold up in an
  audit.
seoTitle: SOC 2 and ISO 27001 Infrastructure Readiness
description: >-
  Infrastructure controls and audit evidence for SOC 2 Type II and ISO 27001 on AWS and GCP: access,
  network, logging, encryption, secrets and backups.
tags: [Security, Networking]
stack:
  - AWS IAM and Google Cloud IAM
  - VPCs, security groups and firewall rules
  - Bastion hosts, VPN and Twingate
  - Cloudflare and Cloud Armor
  - Secrets managers and KMS
  - CloudTrail and Cloud Audit Logs
  - OIDC for CI/CD
outcome: >-
  Controls that hold up in an audit, evidence that is easy to produce, and an infrastructure that
  is safer day to day, not only during audit season.
proof: { label: See how this site is secured, href: /platform }
icon: shield
related: [cloud-infrastructure-management]
order: 2
---

## When teams bring me in

An enterprise customer sent a security questionnaire, a SOC 2 or ISO 27001 audit is coming up,
or a previous audit left findings on the infrastructure side. I have led the infrastructure part
of SOC 2 Type II and ISO 27001 audits and know what auditors ask for.

## What this covers

An auditor issues the SOC 2 report, and a certification body issues the ISO 27001 certificate. I
do neither. My part is the infrastructure: putting the controls in place and collecting the
evidence the auditor tests.

## What I cover

- **Identity and access**: IAM with least privilege, role-based access, access reviews and a clear
  approval trail for production access.
- **Network security**: segmentation across VPCs and subnets, private endpoints, bastion hosts,
  VPN servers and zero-trust access with Twingate, and a WAF at the edge.
- **Secrets and encryption**: secrets in a managed store, never in code or chat, encryption at rest
  and in transit, and keyless CI/CD through OIDC instead of static cloud keys.
- **Policy controls**: blocked public access on storage buckets and internal tools, container base
  image and dependency policies, and image scanning in the pipeline.
- **Audit logging and evidence**: logs that show who changed what, retained for as long as the
  audit needs, and evidence collected as part of normal work.
- **Backup and recovery**: backups that are tested by restoring them, and a recovery plan with
  real targets.

## How I work

I map your current setup against the controls that apply, fix the gaps in order of risk, and leave
you with documentation and evidence your team can keep up after I am gone.
