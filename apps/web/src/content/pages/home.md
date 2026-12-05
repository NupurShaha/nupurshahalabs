---
title: DevOps, SRE and cloud consulting
description: >-
  I build and run the cloud your product depends on. DevOps and SRE consultant for SaaS teams on
  AWS and GCP: Kubernetes, CI/CD and GitOps, observability, security and cost.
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
  liveNote: >-
    Sample values for now. Once the read-only gateway is running, these come from the cluster
    every few seconds, with a dated snapshot if the feed pauses.
  liveNoteSnapshot: >-
    The live feed is paused, so these values come from a snapshot taken {time}.
  liveNoteLive: Read from the cluster every few seconds through a read-only gateway.
  liveP95: p95 latency
  liveUptime: uptime, 30 days
  livePods: pods ready
  liveDeploy: since last deploy
  sampleBadge: Sample data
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
  stage6Bill: Monthly bill
  stage6Amount: $0
  stage6Aws: "Similar machine on AWS: about $86"
  stageLabel: >-
    Isometric drawing of the platform: a network, one Arm virtual machine, four namespaces of
    pods, a delivery pipeline, a Cloudflare tunnel, monitoring and a cost tag.
  liveCta: Look inside the cluster
  servicesHeading: What I can do for your team
  servicesLede: Nine services, each one already proven somewhere on this page.
  timelineLabel: Typical timeline
  waysHeading: Ways to work together
  faqHeading: Questions clients ask
  workHeading: Selected work
  workCta: All case studies
---
