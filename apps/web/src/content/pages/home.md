---
# The <title> (the site name is added after it) and the meta description.
title: DevOps and SRE Consultant for SaaS on AWS and GCP
description: >-
  DevOps and SRE consultant for SaaS teams on AWS and GCP. I set up, fix and run the
  infrastructure your product depends on.
# The first screen (components/Landing.astro): headline, sub, two buttons and the scroll cue.
heading: I take care of everything between code and production.
lede: >-
  DevOps, SRE and cloud consulting for SaaS teams on AWS and GCP, from someone who has run
  enterprise production for 6+ years.
strings:
  secondaryCta: See how it's built
  scrollHint: Scroll to see how this site is built
  storyHeading: How this platform is built
  # The build story (components/Story.astro): the orientation screen before step 1, the progress
  # rail and the step counter. {n} and {total} are filled in.
  orientHeading: This is the platform this website runs on.
  orientBody: >-
    Keep scrolling and it gets built in seven steps, the same way I set up platforms for clients.
    Each step shows what was built and why it matters. At the end, it's live, and you can look
    inside.
  orientCue: Scroll to start with step 1
  railLabel: Build steps
  stepCount: "{n} of {total}"
  # Step 7's three numbers come from the console's data source. The badge says which one:
  # sample data, a dated snapshot ({time}) or live.
  liveP95: p95 latency
  livePods: pods ready
  liveRpm: requests per minute
  sampleBadge: Sample data
  snapshotBadge: "Snapshot, {time}"
  liveBadge: Live from the cluster
  # Labels inside the isometric drawing. The number after "stage" is the chapter that shows it.
  stage1Vcn: VCN 10.0.0.0/16
  stage1Subnet: Public subnet 10.0.1.0/24
  stage1Machine: Ampere A1, 2 OCPU, 12 GB
  stage3Build: build
  stage3Scan: scan
  stage3Sign: sign
  stage3Registry: registry
  stage3Argo: Argo CD
  stage4Edge: Cloudflare edge
  stage4Tunnel: Tunnel, outbound only
  stage4Ports: "Inbound ports open on the node: 0"
  stage5Prometheus: Prometheus
  stage5Chart: p95 latency, last hour
  stage5Alert: OOMKilled, alert fired
  stage5Replaced: Pod replaced, alert resolved
  stage6Bill: Yearly bill
  stage6Amount: $0
  stage6Aws: "Similar machine on AWS: $1,000+"
  stageLabel: >-
    Isometric drawing of the platform: a network, one Arm virtual machine, four namespaces of
    pods, a delivery pipeline, a Cloudflare tunnel, monitoring and a cost tag.
  liveCta: Look inside the cluster
  servicesHeading: DevOps and SRE services for your team
  servicesLede: Nine services. Most of them are at work on the platform above.
  timelineLabel: Typical timeline
  # The tool strip under the services: its label for screen readers (names in tools.yaml).
  toolsLabel: Tools I work with
  waysHeading: Ways to work together
  waysLabel: Ways to work
  faqHeading: Questions clients ask
  workHeading: Consulting services
  workCta: All services
---
