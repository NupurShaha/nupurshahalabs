/**
 * Mock source: clearly labelled sample data with the same shapes the gateway will serve.
 * It simulates a small cluster in memory, including the "delete a demo pod" flow, so the
 * console can be built and tested before the gateway exists (phase 5).
 */
import {
  CHAOS_WINDOW_MS,
  TERMINAL_COMMANDS,
  type ChaosReply,
  type Cluster,
  type ClusterEvent,
  type Data,
  type Delivery,
  type Health,
  type LiveSource,
  type Pod,
  type RequestLine,
  type Run,
  type TerminalCopy,
  type TerminalReply,
  type Traffic,
} from "./live-types";

const NODE = "a1-arm-01";
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)] as T;
const suffix = () => Math.random().toString(36).slice(2, 7).padEnd(5, "x");

interface SimPod {
  ns: string;
  name: string;
  image: string;
  cpuReqM: number;
  memLimMi: number;
  cpuM: number;
  memMi: number;
  startedAt: number;
  phase: Pod["phase"];
  restarts: number;
}

interface ChaosRun {
  at: number;
  victim: SimPod;
  replacement: SimPod;
  step: number;
}

const NAMESPACES: [string, string][] = [
  ["web", "the site and its API"],
  ["gitops", "Argo CD"],
  ["observe", "metrics and logs"],
  ["system", "ingress, tunnel, DNS"],
  ["sandbox", "safe to break"],
];

const PATHS: [string, string, number][] = [
  ["GET", "/", 200],
  ["GET", "/work", 200],
  ["GET", "/_astro/index.css", 304],
  ["GET", "/api/live/cluster", 200],
  ["GET", "/api/live/traffic", 200],
  ["GET", "/work/cs-01", 200],
  ["GET", "/api/health", 200],
  ["GET", "/favicon.svg", 304],
  ["GET", "/wp-login.php", 404],
];
const COLOS = ["BOM", "DEL", "BLR", "MAA", "SIN", "FRA", "LHR", "IAD", "SFO", "DFW"];

const QUERIES: [string, number, number][] = [
  ["SELECT count(*) FROM page_views WHERE ts > $1", 6.1, 212],
  ["SELECT title, body FROM case_studies WHERE slug = $1", 0.42, 3912],
  ["INSERT INTO page_views (path, ts) VALUES ($1, $2)", 0.31, 18240],
  ["UPDATE sessions SET seen_at = $1 WHERE id = $2", 0.27, 9310],
];

const table = (rows: (string | number)[][]): string[] => {
  const widths = (rows[0] ?? []).map(
    (_, i) => Math.max(...rows.map((r) => String(r[i] ?? "").length)) + 3,
  );
  return rows.map((r) =>
    r.map((c, i) => (i < r.length - 1 ? String(c).padEnd(widths[i] ?? 0) : String(c))).join(""),
  );
};

const age = (sec: number) =>
  sec < 60
    ? `${Math.max(0, Math.round(sec))}s`
    : sec < 3600
      ? `${Math.round(sec / 60)}m`
      : sec < 86400
        ? `${Math.round(sec / 3600)}h`
        : `${Math.round(sec / 86400)}d`;

export function createMockSource(opts: { revision: string; terminal: TerminalCopy }): LiveSource {
  const t0 = Date.now();
  const rev = opts.revision;
  const H = 3600e3;
  const D = 24 * H;

  const mk = (
    ns: string,
    name: string,
    image: string,
    cpuReqM: number,
    memLimMi: number,
    ageMs: number,
  ): SimPod => ({
    ns,
    name,
    image,
    cpuReqM,
    memLimMi,
    cpuM: cpuReqM * rnd(0.25, 0.7),
    memMi: memLimMi * rnd(0.35, 0.6),
    startedAt: t0 - ageMs,
    phase: "Running",
    restarts: 0,
  });

  const pods: SimPod[] = [
    mk("web", "web-7d9f6c-x2k4p", `web:${rev}, arm64, signed`, 100, 128, 3 * H),
    mk("web", "web-7d9f6c-m8q2t", `web:${rev}, arm64, signed`, 100, 128, 3 * H),
    mk("web", "api-5c6b8d-r7n3w", `api:${rev}, arm64, signed`, 100, 192, 3 * H),
    mk("web", "api-5c6b8d-h4v9d", `api:${rev}, arm64, signed`, 100, 192, 3 * H),
    mk("gitops", "argocd-server-6b7c9-pq2lm", "argocd:v3.3", 50, 256, 21 * D),
    mk("gitops", "argocd-repo-server-58d4-zz81k", "argocd:v3.3", 50, 256, 21 * D),
    mk("observe", "prometheus-0", "prometheus:v3.9", 200, 1024, 21 * D),
    mk("observe", "grafana-7f9d5-kd2xq", "grafana:12", 100, 256, 21 * D),
    mk("observe", "loki-0", "loki:3.6", 100, 512, 21 * D),
    mk("system", "traefik-6d8b7-c4ngr", "traefik:v3.6", 100, 128, 40 * D),
    mk("system", "cloudflared-5bd7f-w2s9h", "cloudflared:2026", 20, 64, 40 * D),
    mk("system", "coredns-6799f-lm4tq", "coredns:1.12", 100, 170, 40 * D),
    mk("sandbox", "demo-84c6d-a7k2m", "nginx-unprivileged:alpine", 10, 32, 2 * D),
    mk("sandbox", "demo-84c6d-q9w3e", "nginx-unprivileged:alpine", 10, 32, 2 * D),
    mk("sandbox", "demo-84c6d-z5r8t", "nginx-unprivileged:alpine", 10, 32, 2 * D),
  ];

  const events: ClusterEvent[] = [];
  const ev = (reason: string, object: string, message: string, ts = Date.now()) => {
    events.unshift({ ts, reason, object, message });
    events.sort((a, b) => b.ts - a.ts);
    events.length = Math.min(events.length, 6);
  };
  ev("Started", "web/web-7d9f6c-m8q2t", "Started container web", t0 - 3 * H);
  ev("Synced", "argocd/site", `Rolled web to ${rev}`, t0 - 3 * H + 4e3);
  ev("Synced", "argocd/site", "Sync check, no drift from Git", t0 - 41 * 60e3);
  ev("Scraped", "observe/prometheus-0", "15 targets up, 0 down", t0 - 9 * 60e3);
  ev("Synced", "argocd/site", "Sync check, no drift from Git", t0 - 60e3);

  // Traffic and data series, advanced on the clock rather than per call.
  const wave = (i: number, base: number, amp: number, period: number, noise: number) =>
    base + amp * Math.sin(i / period) + rnd(-noise, noise);
  let minute = 30;
  const rpm = Array.from({ length: 30 }, (_, i) => Math.round(wave(i, 130, 38, 4.5, 14)));
  const tps = Array.from({ length: 30 }, (_, i) => +wave(i, 28, 8, 5, 4).toFixed(1));
  let p95 = 48;
  let p99 = 112;
  let err = 0.02;
  let hit = 99.4;
  let busy = 3;
  let idle = 9;
  let lastWalk = Date.now();
  let lastSeries = Date.now();
  let lastLog = 0;
  let lastSync = Date.now();
  const recent: RequestLine[] = [];
  const logLine = (ts: number) => {
    const [method, path, status] = pick(PATHS);
    recent.unshift({
      ts,
      method,
      path,
      status,
      ms: Math.round(status === 304 ? rnd(1, 4) : rnd(6, 58)),
      colo: pick(COLOS),
    });
    recent.length = Math.min(recent.length, 14);
  };
  for (let i = 10; i > 0; i--) logLine(Date.now() - i * 1300);
  lastLog = Date.now();

  let chaos: ChaosRun | null = null;
  let nextAllowedTs = 0;

  /** Advance the simulation to now. Every read calls this first. */
  function step(now = Date.now()) {
    if (now - lastWalk >= 2000) {
      lastWalk = now;
      for (const p of pods) {
        if (p.phase !== "Running") continue;
        p.cpuM = clamp(p.cpuM * rnd(0.86, 1.14), 1, p.cpuReqM * 0.92);
        p.memMi = clamp(p.memMi * rnd(0.98, 1.02), 4, p.memLimMi * 0.9);
      }
      p95 = clamp(p95 + rnd(-3, 3), 38, 66);
      p99 = clamp(p99 + rnd(-6, 6), p95 + 40, 150);
      err = clamp(err + rnd(-0.01, 0.01), 0, 0.06);
      hit = clamp(hit + rnd(-0.1, 0.1), 98.8, 99.8);
      busy = Math.round(rnd(2, 6));
      idle = Math.round(rnd(7, 11));
    }
    while (now - lastSeries >= 10_000) {
      lastSeries += 10_000;
      minute++;
      rpm.shift();
      rpm.push(Math.round(wave(minute, 130, 38, 4.5, 14)));
      tps.shift();
      tps.push(+wave(minute, 28, 8, 5, 4).toFixed(1));
    }
    if (now - lastSync >= 60_000) {
      lastSync = now;
      ev("Synced", "argocd/site", "Sync check, no drift from Git", now);
    }
    if (chaos) advanceChaos(chaos, now);
  }

  function advanceChaos(c: ChaosRun, now: number) {
    const t = now - c.at;
    const v = c.victim;
    const r = c.replacement;
    if (c.step < 1 && t >= 500) {
      c.step = 1;
      pods.splice(pods.indexOf(v) + 1, 0, r);
      ev("SuccessfulCreate", "sandbox/demo-84c6d", `Created pod ${r.name}`, c.at + 500);
    }
    if (c.step < 2 && t >= 1100) {
      c.step = 2;
      ev("Scheduled", `sandbox/${r.name}`, `Assigned to ${NODE}`, c.at + 1100);
    }
    if (c.step < 3 && t >= 1700) {
      c.step = 3;
      pods.splice(pods.indexOf(v), 1);
    }
    if (c.step < 4 && t >= 2100) {
      c.step = 4;
      ev("Pulled", `sandbox/${r.name}`, "Image already present on node", c.at + 2100);
    }
    if (c.step < 5 && t >= 2900) {
      c.step = 5;
      r.phase = "Running";
      r.startedAt = c.at + 2900;
      r.cpuM = 3;
      r.memMi = 9;
      ev("Started", `sandbox/${r.name}`, "Started container demo", c.at + 2900);
      chaos = null;
    }
  }

  const toPod = (p: SimPod, now: number): Pod => ({
    name: p.name,
    phase: p.phase,
    ready: p.phase === "Running",
    restarts: p.restarts,
    ageSec: Math.max(0, (now - p.startedAt) / 1000),
    image: p.image,
    cpuM: Math.round(p.cpuM),
    cpuReqM: p.cpuReqM,
    memMi: Math.round(p.memMi),
    memLimMi: p.memLimMi,
  });

  const runs = (): Run[] => {
    const now = Date.now();
    const r = (sha: string, message: string, agoH: number, s: number[], ok: boolean): Run => ({
      sha,
      message,
      ts: now - agoH * H,
      result: ok ? "ok" : "blocked",
      stages: (["build", "scan", "sign", "sync"] as const).map((name, i) => ({
        name,
        seconds: Math.round((s[i] ?? 0) * 60),
        result: ok ? "ok" : i === 1 ? "failed" : i === 0 ? "ok" : "skipped",
      })),
    });
    return [
      r(rev, "feat: AWS migration case study page", 3, [2.1, 0.8, 0.3, 1.4], true),
      r("9f8e7d6", "fix: cache headers on static assets", 26, [1.9, 0.7, 0.3, 1.2], true),
      r("7e6d5c4", "chore: pin base image by digest", 50, [2.2, 0.8, 0.3, 1.3], true),
      r("5c4b3a2", "chore: bump base image", 52, [2.3, 0.9, 0, 0], false),
      r("3b2a190", "feat: live traffic panel", 98, [2.6, 0.8, 0.3, 1.5], true),
      r("e4d3c2b", "fix: memory limit for grafana", 146, [1.8, 0.7, 0.3, 1.1], true),
    ];
  };

  const readyCount = () => `${pods.filter((p) => p.phase === "Running").length}/${pods.length}`;

  const commands: Record<string, () => string[]> = {
    "kubectl get pods -n web": () => {
      const now = Date.now();
      return table([
        ["NAME", "READY", "STATUS", "RESTARTS", "AGE"],
        ...pods
          .filter((p) => p.ns === "web")
          .map((p) => [
            p.name,
            p.phase === "Running" ? "1/1" : "0/1",
            p.phase,
            p.restarts,
            age((now - p.startedAt) / 1000),
          ]),
      ]);
    },
    "kubectl get nodes": () =>
      table([
        ["NAME", "STATUS", "ROLES", "AGE", "VERSION"],
        [NODE, "Ready", "control-plane,master", "64d", "v1.34.2+k3s1"],
      ]),
    "kubectl top pods -n web": () =>
      table([
        ["NAME", "CPU(cores)", "MEMORY(bytes)"],
        ...pods
          .filter((p) => p.ns === "web")
          .map((p) => [p.name, `${Math.round(p.cpuM)}m`, `${Math.round(p.memMi)}Mi`]),
      ]),
    "argocd app list": () =>
      table([
        ["NAME", "SYNC", "HEALTH", "REVISION", "PATH"],
        ["site", "Synced", "Healthy", rev, "deploy/apps/site"],
      ]),
    "git log --oneline -3": () =>
      runs()
        .slice(0, 3)
        .map((r) => `${r.sha} ${r.message}`),
    "curl -s /api/health": () => [
      JSON.stringify({ status: "ok", version: rev, podsReady: readyCount() }),
    ],
    whoami: () => opts.terminal.whoami,
  };

  const mutating =
    /^(kubectl|k) (delete|apply|edit|exec|scale|patch|create|drain|cordon|rollout|run|cp|port-forward|label|annotate)\b/;

  // Small artificial latency so loading states are exercised like the real network.
  const later = <T>(value: () => T) => new Promise<T>((res) => setTimeout(() => res(value()), 40));

  return {
    kind: "mock",
    cluster: () =>
      later((): Cluster => {
        const now = Date.now();
        step(now);
        const live = pods.filter((p) => p.phase === "Running");
        return {
          nodes: [{ name: NODE, ready: true, arch: "arm64" }],
          cpu: { used: +(live.reduce((a, p) => a + p.cpuM, 0) / 1000 + 0.18).toFixed(2), total: 2 },
          mem: {
            usedGB: +(live.reduce((a, p) => a + p.memMi, 0) / 1024 + 1.4).toFixed(1),
            totalGB: 12,
          },
          namespaces: NAMESPACES.map(([name, note]) => ({
            name,
            note,
            pods: pods.filter((p) => p.ns === name).map((p) => toPod(p, now)),
          })),
          events: events.map((e) => ({ ...e })),
          updated: now,
        };
      }),
    delivery: () =>
      later((): Delivery => {
        const list = runs();
        return {
          lastDeployTs: list[0]?.ts ?? Date.now(),
          deploys30d: 14,
          medianCommitToLiveMin: 5,
          blocked30d: 1,
          argo: { app: "site", sync: "Synced", health: "Healthy", revision: rev },
          sbom: { packages: 212, highOrCritical: 0 },
          runs: list,
        };
      }),
    traffic: () =>
      later((): Traffic => {
        const now = Date.now();
        step(now);
        if (now - lastLog >= 1300) {
          lastLog = now;
          logLine(now);
        }
        return {
          p95Ms: Math.round(p95),
          p99Ms: Math.round(p99),
          rpm: [...rpm],
          errorRatePct: +err.toFixed(2),
          budget: { sloPct: 99.9, usedMin: 3.5, totalMin: 43 },
          recent: recent.map((r) => ({ ...r })),
        };
      }),
    data: () =>
      later((): Data => {
        step();
        return {
          pool: { size: 20, busy, idle },
          tps: [...tps],
          cacheHitPct: +hit.toFixed(1),
          sizeMB: 212,
          queries: QUERIES.map(([shape, mean, calls]) => ({
            shape,
            meanMs: +(mean * rnd(0.9, 1.1)).toFixed(2),
            calls,
          })),
        };
      }),
    health: () => later((): Health => ({ status: "ok", version: rev, podsReady: readyCount() })),
    terminal: (raw: string) =>
      later((): TerminalReply => {
        step();
        const cmd = raw.trim().replace(/\s+/g, " ").slice(0, 120);
        if (cmd === "help") {
          return {
            kind: "ok",
            lines: opts.terminal.help.flatMap((l) =>
              l === "{commands}" ? TERMINAL_COMMANDS.map((c) => `  ${c}`).concat("  clear") : [l],
            ),
          };
        }
        const key = commands[cmd] ? cmd : cmd.startsWith("git log") ? "git log --oneline -3" : null;
        if (key) return { kind: "ok", lines: commands[key]?.() ?? [] };
        if (mutating.test(cmd)) return { kind: "refused", lines: opts.terminal.forbidden };
        return {
          kind: "refused",
          lines: [opts.terminal.unknown.replace("{cmd}", cmd.split(" ")[0] ?? cmd)],
        };
      }),
    chaos: () =>
      later((): ChaosReply => {
        const now = Date.now();
        step(now);
        const candidates = pods.filter((p) => p.ns === "sandbox" && p.phase === "Running");
        if (chaos || now < nextAllowedTs || candidates.length === 0)
          return { accepted: false, nextAllowedTs };
        const victim = pick(candidates);
        victim.phase = "Terminating";
        const replacement: SimPod = {
          ...victim,
          name: victim.name.replace(/-[a-z0-9]{5}$/, `-${suffix()}`),
          phase: "Pending",
          startedAt: now + 500,
          cpuM: 0,
          memMi: 0,
          restarts: 0,
        };
        chaos = { at: now, victim, replacement, step: 0 };
        nextAllowedTs = now + CHAOS_WINDOW_MS;
        ev(
          "Killing",
          `sandbox/${victim.name}`,
          "Stopping container demo, requested from this page",
          now,
        );
        return { accepted: true, pod: victim.name, nextAllowedTs };
      }),
  };
}
