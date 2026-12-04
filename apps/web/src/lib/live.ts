/**
 * The console's only data door. Components never fetch on their own; they ask this module.
 *
 * Order (docs/redesign/ARCHITECTURE.md): live gateway, then the last good snapshot, then mock.
 * site.config.ts `features.liveData` picks the starting point: "mock" skips the probes
 * (used until the gateway exists in phase 5), "auto" tries them in order.
 */
import { createMockSource } from "./live-mock";
import type {
  ChaosReply,
  Cluster,
  Data,
  Delivery,
  Health,
  LiveSource,
  TerminalCopy,
  TerminalReply,
  Traffic,
} from "./live-types";

export type { LiveSource, SourceKind } from "./live-types";
export * from "./live-types";

export interface LiveOptions {
  mode: "mock" | "auto";
  /** Build revision, used by the mock so its sample SHA matches the footer. */
  revision: string;
  terminal: TerminalCopy & { paused: string[] };
  /** Base path of the gateway. */
  api?: string;
}

const TIMEOUT_MS = 2500;

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...init,
      signal: ctl.signal,
      headers: { accept: "application/json", ...init?.headers },
    });
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function gatewaySource(api: string): LiveSource {
  const get =
    <T>(name: string) =>
    () =>
      getJson<T>(`${api}/${name}`);
  const post = <T>(name: string, body: unknown) =>
    getJson<T>(`${api}/${name}`, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    });
  return {
    kind: "live",
    cluster: get<Cluster>("cluster"),
    delivery: get<Delivery>("delivery"),
    traffic: get<Traffic>("traffic"),
    data: get<Data>("data"),
    health: get<Health>("health"),
    terminal: (cmd) => post<TerminalReply>("terminal", { cmd }),
    // Phase 5 adds the Turnstile token here.
    chaos: () => post<ChaosReply>("chaos", {}),
  };
}

interface Snapshot {
  asOf: number;
  cluster: Cluster;
  delivery: Delivery;
  traffic: Traffic;
  data: Data;
  health: Health;
}

function snapshotSource(snap: Snapshot, paused: string[]): LiveSource {
  const v =
    <T>(value: T) =>
    () =>
      Promise.resolve(structuredClone(value));
  return {
    kind: "snapshot",
    asOf: snap.asOf,
    cluster: v(snap.cluster),
    delivery: v(snap.delivery),
    traffic: v(snap.traffic),
    data: v(snap.data),
    health: v(snap.health),
    terminal: () => Promise.resolve({ kind: "refused", lines: paused }),
    chaos: () => Promise.resolve({ accepted: false, nextAllowedTs: Date.now() + 60_000 }),
  };
}

let chosen: Promise<LiveSource> | null = null;

/** Resolve the source once per page view. */
export function liveSource(opts: LiveOptions): Promise<LiveSource> {
  chosen ??= (async () => {
    const mock = () => createMockSource({ revision: opts.revision, terminal: opts.terminal });
    if (opts.mode === "mock") return mock();
    const api = opts.api ?? "/api/live";
    try {
      const health = await getJson<Health>(`${api}/health`);
      if (health.status) return gatewaySource(api);
    } catch {
      /* fall through to the snapshot */
    }
    try {
      return snapshotSource(await getJson<Snapshot>("/snapshot.json"), opts.terminal.paused);
    } catch {
      return mock();
    }
  })();
  return chosen;
}
