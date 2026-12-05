/**
 * The console data contract (docs/redesign/ARCHITECTURE.md, "Console data contract").
 * The mock adapter, the snapshot file and the Go gateway all return exactly these shapes.
 * Every field is allowlisted: no IPs, hostnames beyond the node name, env vars or log lines.
 */

export type PodPhase = "Pending" | "Running" | "Succeeded" | "Failed" | "Unknown" | "Terminating";

export interface Pod {
  name: string;
  phase: PodPhase;
  ready: boolean;
  restarts: number;
  ageSec: number;
  image: string;
  cpuM: number;
  cpuReqM: number;
  memMi: number;
  memLimMi: number;
}

export interface Namespace {
  name: string;
  note: string;
  pods: Pod[];
}

export interface ClusterEvent {
  /** Epoch milliseconds. */
  ts: number;
  reason: string;
  object: string;
  message: string;
}

export interface Cluster {
  nodes: { name: string; ready: boolean; arch: string }[];
  cpu: { used: number; total: number };
  mem: { usedGB: number; totalGB: number };
  namespaces: Namespace[];
  events: ClusterEvent[];
  updated: number;
}

export interface Stage {
  name: "build" | "scan" | "sign" | "sync";
  seconds: number;
  result: "ok" | "failed" | "skipped";
}

export interface Run {
  sha: string;
  message: string;
  ts: number;
  stages: Stage[];
  result: "ok" | "blocked";
}

export interface Delivery {
  lastDeployTs: number;
  deploys30d: number;
  medianCommitToLiveMin: number;
  blocked30d: number;
  argo: { app: string; sync: string; health: string; revision: string };
  sbom: { packages: number; highOrCritical: number };
  runs: Run[];
}

export interface RequestLine {
  ts: number;
  method: string;
  path: string;
  status: number;
  ms: number;
  colo: string;
}

export interface Traffic {
  p95Ms: number;
  p99Ms: number;
  /** Requests per minute, oldest first, 30 values. */
  rpm: number[];
  errorRatePct: number;
  budget: { sloPct: number; usedMin: number; totalMin: number };
  recent: RequestLine[];
}

export interface Data {
  pool: { size: number; busy: number; idle: number };
  /** Transactions per second, oldest first, 30 values. */
  tps: number[];
  cacheHitPct: number;
  sizeMB: number;
  queries: { shape: string; meanMs: number; calls: number }[];
}

export interface Health {
  status: "ok" | "degraded";
  version: string;
  podsReady: string;
  /**
   * Ports open to the internet on the node. Optional: the gateway does not report it yet, and
   * the page shows the number only when a source does.
   */
  inboundPorts?: number;
}

export interface TerminalReply {
  /** ok: normal output. refused: a forbidden or unknown command. */
  kind: "ok" | "refused";
  lines: string[];
}

export interface ChaosReply {
  accepted: boolean;
  /** The pod being deleted, when accepted. */
  pod?: string;
  /** Epoch milliseconds when the next run is allowed (global lock). */
  nextAllowedTs: number;
}

/** Where the numbers on the page come from. The page always says which one it is. */
export type SourceKind = "live" | "snapshot" | "mock";

export interface LiveSource {
  readonly kind: SourceKind;
  /** For a snapshot: when it was taken (epoch ms). */
  readonly asOf?: number;
  cluster(): Promise<Cluster>;
  delivery(): Promise<Delivery>;
  traffic(): Promise<Traffic>;
  data(): Promise<Data>;
  health(): Promise<Health>;
  terminal(cmd: string): Promise<TerminalReply>;
  /** The live source asks Cloudflare Turnstile for a token first; its widget renders in `host`. */
  chaos(host?: HTMLElement): Promise<ChaosReply>;
}

/** Copy the terminal needs. In production the gateway owns these; the mock takes them from content. */
export interface TerminalCopy {
  greeting: string[];
  help: string[];
  whoami: string[];
  forbidden: string[];
  /** "{cmd}" is replaced with the first word the visitor typed. */
  unknown: string;
}

/** The fixed allowlist, matched exactly (after collapsing spaces). Keep it in step with
 * apps/gateway/internal/terminal. */
export const TERMINAL_COMMANDS = [
  "kubectl get pods -n site",
  "kubectl get nodes",
  "kubectl top pods -n site",
  "argocd app list",
  "git log --oneline -3",
  "curl -s /api/health",
] as const;

export const CHAOS_WINDOW_MS = 10 * 60 * 1000;

/** kubectl verbs that change the cluster: answered with the "forbidden" copy. */
export const MUTATING =
  /^(kubectl|k) (delete|apply|edit|exec|scale|patch|create|drain|cordon|rollout|run|cp|port-forward|label|annotate)\b/;

/**
 * Answers that are pure copy (help, whoami, refusals), shared by every source so the words live
 * in src/content/console.yaml. Returns null for an allowlisted command, which needs data.
 */
export function localTerminal(raw: string, copy: TerminalCopy): TerminalReply | null {
  const cmd = raw.trim().replace(/\s+/g, " ").slice(0, 120);
  if (cmd === "help") {
    return {
      kind: "ok",
      lines: copy.help.flatMap((l) =>
        l === "{commands}"
          ? TERMINAL_COMMANDS.map((c) => `  ${c}`).concat("  whoami", "  clear")
          : [l],
      ),
    };
  }
  if (cmd === "whoami") return { kind: "ok", lines: copy.whoami };
  if ((TERMINAL_COMMANDS as readonly string[]).includes(cmd)) return null;
  if (MUTATING.test(cmd)) return { kind: "refused", lines: copy.forbidden };
  return { kind: "refused", lines: [copy.unknown.replace("{cmd}", cmd.split(" ")[0] ?? cmd)] };
}
