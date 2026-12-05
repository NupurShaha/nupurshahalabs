/**
 * The console's only data door. Components never fetch on their own; they ask this module.
 *
 * Order (docs/redesign/ARCHITECTURE.md): live gateway, then the last good snapshot, then mock.
 * site.config.ts `features.liveData` picks the starting point: "mock" skips the probes,
 * "auto" tries them in order.
 */
import { createMockSource } from "./live-mock";
import { localTerminal } from "./live-types";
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
  /** Cloudflare Turnstile site key for the chaos button. Empty: the button stays off when live. */
  turnstileSiteKey?: string;
}

const TIMEOUT_MS = 2500;

async function getJson<T>(url: string, init?: RequestInit, timeoutMs = TIMEOUT_MS): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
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

function gatewaySource(api: string, opts: LiveOptions): LiveSource {
  const get =
    <T>(name: string) =>
    () =>
      getJson<T>(`${api}/${name}`);
  const post = <T>(name: string, body: unknown, timeoutMs?: number) =>
    getJson<T>(
      `${api}/${name}`,
      {
        method: "POST",
        body: JSON.stringify(body),
        headers: { "content-type": "application/json" },
      },
      timeoutMs,
    );
  return {
    kind: "live",
    cluster: get<Cluster>("cluster"),
    delivery: get<Delivery>("delivery"),
    traffic: get<Traffic>("traffic"),
    data: get<Data>("data"),
    health: get<Health>("health"),
    // Copy-only answers never leave the page; the gateway sees allowlisted commands only.
    terminal: (cmd) =>
      Promise.resolve(localTerminal(cmd, opts.terminal)).then(
        (local) =>
          local ?? post<TerminalReply>("terminal", { cmd: cmd.trim().replace(/\s+/g, " ") }),
      ),
    chaos: async (host) => {
      const token = await turnstileToken(opts.turnstileSiteKey ?? "", host);
      return post<ChaosReply>("chaos", { token }, 10_000);
    },
  };
}

interface TurnstileApi {
  render(el: HTMLElement, o: Record<string, unknown>): string;
  execute(id: string): void;
  remove(id: string): void;
}

let turnstileLoad: Promise<TurnstileApi> | null = null;

/** Load Cloudflare Turnstile only when someone presses the chaos button. */
function loadTurnstile(): Promise<TurnstileApi> {
  turnstileLoad ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => {
      const api = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
      if (api) resolve(api);
      else reject(new Error("turnstile missing"));
    };
    s.onerror = () => {
      turnstileLoad = null;
      reject(new Error("turnstile failed to load"));
    };
    document.head.append(s);
  });
  return turnstileLoad;
}

/** One token for the "chaos" action. The widget shows itself in `host` only if it must. */
async function turnstileToken(siteKey: string, host?: HTMLElement): Promise<string> {
  if (!siteKey) throw new Error("no turnstile site key");
  const api = await loadTurnstile();
  const el = document.createElement("div");
  (host ?? document.body).append(el);
  return new Promise<string>((resolve, reject) => {
    let id = "";
    const done = (fn: () => void) => {
      fn();
      queueMicrotask(() => {
        if (id) api.remove(id);
        el.remove();
      });
    };
    id = api.render(el, {
      sitekey: siteKey,
      action: "chaos",
      execution: "execute",
      appearance: "interaction-only",
      callback: (token: string) => done(() => resolve(token)),
      "error-callback": () => done(() => reject(new Error("turnstile error"))),
      "expired-callback": () => done(() => reject(new Error("turnstile expired"))),
      "timeout-callback": () => done(() => reject(new Error("turnstile timeout"))),
    });
    api.execute(id);
  });
}

interface Snapshot {
  asOf: number;
  cluster: Cluster;
  delivery: Delivery;
  traffic: Traffic;
  data: Data;
  health: Health;
}

function snapshotSource(snap: Snapshot, copy: TerminalCopy, paused: string[]): LiveSource {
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
    terminal: (cmd) =>
      Promise.resolve(localTerminal(cmd, copy) ?? { kind: "refused", lines: paused }),
    chaos: () => Promise.resolve({ accepted: false, nextAllowedTs: Date.now() + 60_000 }),
  };
}

/** The snapshot ConfigMap starts as a placeholder; only a complete one is used. */
function isSnapshot(s: unknown): s is Snapshot {
  const v = s as Partial<Snapshot> | null;
  return (
    !!v &&
    typeof v.asOf === "number" &&
    v.asOf > 0 &&
    Array.isArray(v.cluster?.namespaces) &&
    Array.isArray(v.delivery?.runs) &&
    Array.isArray(v.traffic?.rpm) &&
    Array.isArray(v.data?.tps) &&
    typeof v.health?.podsReady === "string"
  );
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
      if (health.status === "ok" || health.status === "degraded") return gatewaySource(api, opts);
    } catch {
      /* fall through to the snapshot */
    }
    try {
      const snap = await getJson<Snapshot>("/snapshot.json");
      if (isSnapshot(snap)) return snapshotSource(snap, opts.terminal, opts.terminal.paused);
    } catch {
      /* fall through to the sample data */
    }
    return mock();
  })();
  return chosen;
}
