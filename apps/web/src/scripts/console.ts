/**
 * The console data app. Reads ONLY through src/lib/live.ts (mock now, gateway in phase 5).
 *
 * Rules carried over from the design spec:
 * - Ticks every 2 s, and only while the console is on screen and the tab is visible.
 * - The request log ticks every 1.3 s, and only on the Traffic tab.
 * - Tab switches, terminal output and the request log are instant (no animation).
 * - Every update writes text nodes, classes and attributes in place; nothing rebuilds markup on
 *   a timer, so keyboard focus and screen reader position survive a refresh.
 */
import {
  liveSource,
  type ChaosReply,
  type Cluster,
  type Data,
  type Delivery,
  type LiveSource,
  type Pod,
  type Traffic,
} from "../lib/live";
import type { ConsoleShell, TabKey } from "./console-shell";
import { holdToConfirm } from "./hold";
import { readLiveConfig } from "./live-config";

interface Copy {
  strings: Record<string, string>;
  status: { mock: string; snapshot: string; live: string; synced: string; loading: string };
  notes: { mock: string; snapshot: string; live: string };
}

const FRESH_SEC = 14;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const clock = (ts: number) => new Date(ts).toTimeString().slice(0, 8);
const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
const ago = (ts: number) => {
  const min = Math.round((Date.now() - ts) / 60000);
  if (min < 60) return rtf.format(-min, "minute");
  const h = Math.round(min / 60);
  if (h < 24) return rtf.format(-h, "hour");
  return rtf.format(-Math.round(h / 24), "day");
};
const age = (sec: number) =>
  sec < 60
    ? `${Math.round(sec)}s`
    : sec < 3600
      ? `${Math.round(sec / 60)}m`
      : sec < 86400
        ? `${Math.round(sec / 3600)}h`
        : `${Math.round(sec / 86400)}d`;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
}
const setText = (el: Element | null | undefined, text: string) => {
  if (el && el.textContent !== text) el.textContent = text;
};

const cfgHasTurnstile = () => Boolean(readLiveConfig().turnstileSiteKey);

export async function startConsole(shell: ConsoleShell): Promise<void> {
  const root = shell.root;
  const copy = JSON.parse(root.dataset.console ?? "{}") as Copy;
  const S = copy.strings;
  const t = (key: string, vars: Record<string, string | number> = {}) =>
    (S[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
  const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector<E>(sel);
  const kpi = (pane: string, key: string, value: string) =>
    setText(q(`[data-kpis="${pane}"] [data-v="${key}"]`), value);

  const source: LiveSource = await liveSource(readLiveConfig());
  const statusEl = q("[data-status]");
  const syncedEl = q("[data-synced]");
  setText(statusEl, copy.status[source.kind]);
  if (source.kind !== "mock") {
    // Real data: the sample badge goes.
    const note = q("[data-source-note]");
    const when = source.asOf
      ? new Date(source.asOf).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
      : "";
    setText(
      note,
      source.kind === "live" ? copy.notes.live : copy.notes.snapshot.replace("{time}", when),
    );
  }
  const synced = () => setText(syncedEl, copy.status.synced.replace("{time}", clock(Date.now())));

  /* ---------------- Cluster ---------------- */
  const nsRows = q("[data-nsrows]");
  const detail = q("[data-detail]");
  const events = q("[data-events]");
  const rows = new Map<string, { pods: HTMLElement; buttons: Map<string, HTMLButtonElement> }>();
  let cluster: Cluster | null = null;
  let selected = "";

  const allPods = () =>
    cluster?.namespaces.flatMap((n) => n.pods.map((p) => ({ ns: n.name, pod: p }))) ?? [];

  // Detail panel: built once, then updated in place.
  const dRefs = (() => {
    if (!detail) return null;
    const head = h("div", "dh");
    const name = h("b");
    const chip = h("span", "chip");
    head.append(name, chip);
    const dl = h("dl");
    const field = (label: string, wide = false) => {
      const wrap = h("div", wide ? "w" : "");
      const dd = h("dd");
      wrap.append(h("dt", "", label), dd);
      dl.append(wrap);
      return dd;
    };
    const ns = field(t("detailNamespace"));
    const node = field(t("detailNode"));
    const ageEl = field(t("detailAge"));
    const restarts = field(t("detailRestarts"));
    const image = field(t("detailImage"), true);
    const bar = () => {
      const wrap = h("div", "mbar");
      const label = h("span");
      const track = h("i");
      const fill = h("b");
      track.append(fill);
      wrap.append(label, track);
      return { wrap, label, fill };
    };
    const cpu = bar();
    const mem = bar();
    detail.append(head, dl, cpu.wrap, mem.wrap);
    return { name, chip, ns, node, ageEl, restarts, image, cpu, mem };
  })();

  function renderDetail() {
    const found = allPods().find((x) => x.pod.name === selected);
    if (!found || !dRefs || !cluster) return;
    const { ns, pod } = found;
    setText(dRefs.name, pod.name);
    setText(dRefs.chip, pod.phase);
    dRefs.chip.className = `chip ${pod.phase}`;
    setText(dRefs.ns, ns);
    setText(dRefs.node, cluster.nodes[0]?.name ?? "");
    setText(dRefs.ageEl, age(pod.ageSec));
    setText(dRefs.restarts, String(pod.restarts));
    setText(dRefs.image, pod.image);
    setText(dRefs.cpu.label, t("detailCpu", { used: pod.cpuM, req: pod.cpuReqM }));
    dRefs.cpu.fill.style.transform = `scaleX(${clamp01(pod.cpuM / pod.cpuReqM).toFixed(3)})`;
    setText(dRefs.mem.label, t("detailMem", { used: pod.memMi, lim: pod.memLimMi }));
    dRefs.mem.fill.style.transform = `scaleX(${clamp01(pod.memMi / pod.memLimMi).toFixed(3)})`;
  }

  const podClass = (p: Pod) => {
    const phase = p.phase.toLowerCase();
    const fresh = p.phase === "Running" && p.ageSec < FRESH_SEC && p.restarts === 0;
    return `pod ${phase}${fresh ? " fresh" : ""}`;
  };

  function renderCluster(c: Cluster) {
    cluster = c;
    if (!selected || !allPods().some((x) => x.pod.name === selected))
      selected = allPods()[0]?.pod.name ?? "";
    for (const ns of c.namespaces) {
      let row = rows.get(ns.name);
      if (!row && nsRows) {
        const el = h("div", "nsr");
        const label = h("div", "nsn");
        label.append(h("b", "", ns.name), h("span", "", ns.note));
        const pods = h("div", "pods");
        el.append(label, pods);
        nsRows.append(el);
        row = { pods, buttons: new Map() };
        rows.set(ns.name, row);
      }
      if (!row) continue;
      const seen = new Set<string>();
      let prev: HTMLButtonElement | null = null;
      for (const p of ns.pods) {
        seen.add(p.name);
        let b = row.buttons.get(p.name);
        if (!b) {
          b = h("button");
          b.type = "button";
          b.dataset.n = p.name;
          b.title = p.name;
          row.buttons.set(p.name, b);
        }
        // Keep DOM order equal to API order without moving nodes that are already in place.
        const want: Element | null = prev ? prev.nextElementSibling : row.pods.firstElementChild;
        if (want !== b) row.pods.insertBefore(b, want);
        prev = b;
        const cls = podClass(p);
        if (b.className !== cls) b.className = cls;
        const pressed = String(p.name === selected);
        if (b.getAttribute("aria-pressed") !== pressed) b.setAttribute("aria-pressed", pressed);
        const label = t("podLabel", { name: p.name, phase: p.phase });
        if (b.getAttribute("aria-label") !== label) b.setAttribute("aria-label", label);
      }
      for (const [name, b] of row.buttons) {
        if (seen.has(name)) continue;
        const hadFocus = document.activeElement === b;
        b.remove();
        row.buttons.delete(name);
        if (hadFocus) (row.pods.querySelector("button") ?? nsRows)?.focus();
      }
    }
    const pods = allPods().map((x) => x.pod);
    const ready = pods.filter((p) => p.ready).length;
    const node = c.nodes.filter((n) => n.ready).length;
    kpi("cluster", "nodes", t("kpiNodesValue", { ready: node, total: c.nodes.length }));
    kpi("cluster", "pods", t("ofValue", { used: ready, total: pods.length }));
    kpi("cluster", "cpu", t("ofValue", { used: c.cpu.used.toFixed(2), total: c.cpu.total }));
    kpi("cluster", "mem", t("memValue", { used: c.mem.usedGB.toFixed(1), total: c.mem.totalGB }));
    renderDetail();
    renderEvents(c);
  }

  let eventsSig = "";
  function renderEvents(c: Cluster) {
    if (!events) return;
    const sig = c.events.map((e) => `${e.ts}${e.reason}${e.object}`).join("|");
    if (sig === eventsSig) return;
    eventsSig = sig;
    events.replaceChildren(
      ...c.events.slice(0, 6).map((e) => {
        const row = h("div", "evr");
        const time = h("time", "", clock(e.ts));
        time.dateTime = new Date(e.ts).toISOString();
        const msg = h("span", "", `${e.message} `);
        msg.append(h("i", "", e.object));
        row.append(time, h("b", "", e.reason), msg);
        return row;
      }),
    );
  }

  nsRows?.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("button.pod");
    if (!b?.dataset.n || !cluster) return;
    selected = b.dataset.n;
    renderCluster(cluster);
  });

  /* Chaos: delete one sandbox pod, then follow the replacement by polling cluster. */
  const chaosBtn = q<HTMLButtonElement>("[data-chaos-btn]");
  const chaosNote = q("[data-chaos-note]");
  const chaosLabel = chaosBtn?.querySelector("[data-chaos-label]");
  let chaosRun: { t0: number; victim: string; before: Set<string>; replacement: string } | null =
    null;
  let countdownTimer = 0;
  const mmss = (ms: number) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  function countdown(until: number) {
    clearInterval(countdownTimer);
    if (!chaosBtn) return;
    const step = () => {
      const left = until - Date.now();
      if (left <= 0) {
        clearInterval(countdownTimer);
        chaosBtn.disabled = false;
        setText(chaosLabel, t("chaosButton"));
        setText(chaosNote, t("chaosNote"));
        return;
      }
      chaosBtn.disabled = true;
      setText(chaosLabel, t("chaosWait", { time: mmss(left) }));
    };
    step();
    countdownTimer = window.setInterval(step, 1000);
  }
  let nextAllowed = 0;
  // The fill stays full from the moment the hold completes until the run ends.
  const endRun = () => chaosBtn?.classList.remove("fired");
  async function runChaos() {
    if (!chaosBtn || chaosRun) return;
    chaosBtn.disabled = true;
    setText(chaosLabel, t("chaosBusy"));
    const before = new Set(
      allPods()
        .filter((x) => x.ns === "sandbox")
        .map((x) => x.pod.name),
    );
    const t0 = Date.now();
    let reply: ChaosReply;
    try {
      reply = await source.chaos(q("[data-chaos-widget]") ?? undefined);
    } catch {
      setText(chaosNote, t("chaosFailed"));
      chaosBtn.disabled = false;
      setText(chaosLabel, t("chaosButton"));
      endRun();
      return;
    }
    nextAllowed = reply.nextAllowedTs;
    if (!reply.accepted || !reply.pod) {
      setText(chaosNote, t("chaosRefused", { time: mmss(reply.nextAllowedTs - Date.now()) }));
      endRun();
      countdown(reply.nextAllowedTs);
      return;
    }
    chaosRun = { t0, victim: reply.pod, before, replacement: "" };
    selected = reply.pod;
    void pollCluster();
  }
  if (chaosBtn) {
    holdToConfirm(chaosBtn, {
      onConfirm: () => {
        setText(chaosNote, t("chaosNote"));
        void runChaos();
      },
      onShort: () => setText(chaosNote, t("chaosHoldHint")),
    });
  }
  function followChaos(c: Cluster) {
    if (!chaosRun) return;
    const sandbox = c.namespaces.find((n) => n.name === "sandbox")?.pods ?? [];
    if (!chaosRun.replacement) {
      const fresh = sandbox.find((p) => !chaosRun?.before.has(p.name));
      if (fresh) {
        chaosRun.replacement = fresh.name;
        selected = fresh.name;
      }
    }
    const rep = sandbox.find((p) => p.name === chaosRun?.replacement);
    if (rep?.phase === "Running" && rep.ready) {
      // When the replacement started, by the cluster's clock (updated minus its age), so the
      // edge cache delay is not counted.
      const started = c.updated - rep.ageSec * 1000;
      const secs = Math.max(1, Math.round((started - chaosRun.t0) / 1000)).toString();
      setText(chaosNote, t("chaosDone", { seconds: secs }));
      chaosRun = null;
      endRun();
      countdown(nextAllowed);
    }
  }

  /* ---------------- Delivery ---------------- */
  let runsSig = "";
  function renderDelivery(d: Delivery) {
    kpi("delivery", "last", ago(d.lastDeployTs));
    kpi("delivery", "deploys", String(d.deploys30d));
    kpi("delivery", "median", t("kpiMedianValue", { min: d.medianCommitToLiveMin }));
    kpi("delivery", "blocked", String(d.blocked30d));
    setText(q('.argo [data-v="argo"]'), t("argoLine", { ...d.argo }));
    setText(
      q('.argo [data-v="sbom"]'),
      t("sbomLine", { packages: d.sbom.packages, high: d.sbom.highOrCritical }),
    );
    const body = q("[data-runs]");
    const sig = d.runs.map((r) => r.sha + r.result).join("|") + ago(d.runs[0]?.ts ?? 0);
    if (!body || sig === runsSig) return;
    runsSig = sig;
    const cls: Record<string, string> = {
      build: "sg-build",
      scan: "sg-scan",
      sign: "sg-sign",
      sync: "sg-sync",
    };
    body.replaceChildren(
      ...d.runs.map((r) => {
        const tr = h("tr");
        const ok = r.result === "ok";
        const total = r.stages.reduce((a, s) => a + s.seconds, 0);
        const msg = h("td", "msg", r.message);
        msg.append(h("br"), h("small", "", ago(r.ts)));
        const bar = h("div", "stg");
        bar.setAttribute("role", "img");
        bar.setAttribute("aria-label", t(ok ? "runOkLabel" : "runBlockedLabel"));
        for (const s of r.stages) {
          if (!s.seconds) continue;
          const seg = h("i", `${cls[s.name] ?? ""}${s.result === "failed" ? " fail" : ""}`);
          seg.style.width = `${((s.seconds / 360) * 100).toFixed(1)}%`;
          bar.append(seg);
        }
        const pipe = h("td");
        pipe.append(bar);
        const res = h("td");
        res.append(h("span", `res ${ok ? "ok" : "no"}`, t(ok ? "runOk" : "runBlocked")));
        tr.append(
          h("td", "sha", r.sha),
          msg,
          pipe,
          h("td", "", t("runsTookValue", { min: (total / 60).toFixed(1) })),
          res,
        );
        return tr;
      }),
    );
  }

  /* ---------------- Charts (ResizeObserver, attributes updated in place) ---------------- */
  const NS_SVG = "http://www.w3.org/2000/svg";
  function chart(svg: SVGSVGElement, unitKey: string) {
    const make = <K extends keyof SVGElementTagNameMap>(tag: K, cls = "") => {
      const el = document.createElementNS(NS_SVG, tag);
      if (cls) el.setAttribute("class", cls);
      return el;
    };
    const grid = [0, 1, 2].map(() => ({ line: make("line", "cg"), label: make("text") }));
    const area = make("path", "ca");
    const line = make("path", "cline");
    const dot = make("circle", "cdot");
    const start = make("text");
    const end = make("text");
    dot.setAttribute("r", "4");
    grid.forEach((g) => {
      g.label.setAttribute("text-anchor", "end");
      svg.append(g.line, g.label);
    });
    end.setAttribute("text-anchor", "end");
    start.textContent = t("chartStart");
    svg.append(area, line, dot, start, end);
    let last: number[] = [];
    const draw = (data: number[] = last) => {
      last = data;
      const w = svg.clientWidth;
      const ht = svg.clientHeight;
      if (!w || !data.length) return;
      svg.setAttribute("viewBox", `0 0 ${w} ${ht}`);
      const L = 34,
        R = 8,
        T = 10,
        B = 20;
      const mx = Math.ceil((Math.max(...data) * 1.25) / 10) * 10 || 10;
      const x = (i: number) => L + (i * (w - L - R)) / (data.length - 1);
      const y = (v: number) => T + (1 - v / mx) * (ht - T - B);
      grid.forEach((g, k) => {
        const v = (mx * k) / 2;
        const yy = y(v).toFixed(1);
        g.line.setAttribute("x1", String(L));
        g.line.setAttribute("x2", String(w - R));
        g.line.setAttribute("y1", yy);
        g.line.setAttribute("y2", yy);
        g.label.setAttribute("x", String(L - 6));
        g.label.setAttribute("y", String(+yy + 4));
        setText(g.label, String(Math.round(v)));
      });
      const pts = data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
      line.setAttribute("d", `M${pts.join("L")}`);
      area.setAttribute(
        "d",
        `M${pts.join("L")}L${x(data.length - 1).toFixed(1)},${y(0)}L${L},${y(0)}Z`,
      );
      dot.setAttribute("cx", x(data.length - 1).toFixed(1));
      dot.setAttribute("cy", y(data.at(-1) ?? 0).toFixed(1));
      start.setAttribute("x", String(L));
      start.setAttribute("y", String(ht - 3));
      end.setAttribute("x", String(w - R));
      end.setAttribute("y", String(ht - 3));
      setText(end, t("chartEnd", { value: data.at(-1) ?? 0, unit: t(unitKey) }));
    };
    new ResizeObserver(() => draw()).observe(svg);
    return draw;
  }
  const rpmSvg = q<SVGSVGElement>('[data-chart="rpm"]');
  const tpsSvg = q<SVGSVGElement>('[data-chart="tps"]');
  const drawRpm = rpmSvg ? chart(rpmSvg, "rpmUnit") : () => {};
  const drawTps = tpsSvg ? chart(tpsSvg, "tpsUnit") : () => {};

  /* ---------------- Traffic ---------------- */
  const reqlog = q("[data-reqlog]");
  const seenReq = new Set<string>();
  function renderTraffic(tr: Traffic) {
    kpi("traffic", "p95", t("msValue", { ms: tr.p95Ms }));
    kpi("traffic", "p99", t("msValue", { ms: tr.p99Ms }));
    kpi("traffic", "rpm", String(tr.rpm.at(-1) ?? 0));
    kpi("traffic", "err", t("pctValue", { pct: tr.errorRatePct.toFixed(2) }));
    drawRpm(tr.rpm);
    const left = Math.max(0, 1 - tr.budget.usedMin / tr.budget.totalMin);
    const meter = q("[data-budget]");
    if (meter) meter.style.transform = `scaleX(${left.toFixed(3)})`;
    setText(
      q("[data-budget-note]"),
      t("budgetNote", {
        slo: tr.budget.sloPct,
        used: tr.budget.usedMin,
        total: tr.budget.totalMin,
        left: Math.round(left * 100),
      }),
    );
    if (!reqlog) return;
    // Oldest first, so each new line is prepended on top of the previous one.
    for (const r of [...tr.recent].reverse()) {
      const key = `${r.ts}${r.path}${r.colo}`;
      if (seenReq.has(key)) continue;
      seenReq.add(key);
      const row = h("div", "lr");
      row.dataset.key = key;
      row.append(
        h("time", "", clock(r.ts)),
        h("b", "", r.method),
        h("span", "p", r.path),
        h("span", `s${String(r.status)[0]}`, String(r.status)),
        h("span", "", t("msValue", { ms: r.ms })),
        h("span", "c", r.colo),
      );
      reqlog.prepend(row);
    }
    while (reqlog.children.length > 14) {
      const lastRow = reqlog.lastElementChild as HTMLElement | null;
      if (lastRow?.dataset.key) seenReq.delete(lastRow.dataset.key);
      lastRow?.remove();
    }
  }

  /* ---------------- Database ---------------- */
  const pool = q("[data-pool]");
  const queries = q("[data-queries]");
  function renderData(d: Data) {
    kpi("data", "pool", t("ofValue", { used: d.pool.busy, total: d.pool.size }));
    kpi("data", "tps", String(d.tps.at(-1) ?? 0));
    kpi("data", "hit", t("pctValue", { pct: d.cacheHitPct.toFixed(1) }));
    kpi("data", "size", t("sizeValue", { mb: d.sizeMB }));
    if (pool) {
      while (pool.children.length < d.pool.size) pool.append(h("i"));
      while (pool.children.length > d.pool.size) pool.lastElementChild?.remove();
      [...pool.children].forEach((cell, i) => {
        const cls = i < d.pool.busy ? "a" : i < d.pool.busy + d.pool.idle ? "d" : "";
        if (cell.className !== cls) cell.className = cls;
      });
    }
    setText(
      q("[data-pool-note]"),
      t("poolNote", {
        busy: d.pool.busy,
        idle: d.pool.idle,
        free: d.pool.size - d.pool.busy - d.pool.idle,
        size: d.pool.size,
      }),
    );
    drawTps(d.tps);
    if (queries) {
      d.queries.forEach((row, i) => {
        let tr = queries.children[i] as HTMLTableRowElement | undefined;
        if (!tr) {
          tr = h("tr");
          tr.append(h("td"), h("td"), h("td"));
          queries.append(tr);
        }
        setText(tr.cells[0], row.shape);
        setText(tr.cells[1], t("msValue", { ms: row.meanMs.toFixed(2) }));
        setText(tr.cells[2], row.calls.toLocaleString("en-US"));
      });
      while (queries.children.length > d.queries.length) queries.lastElementChild?.remove();
    }
  }

  /* ---------------- Terminal: fixed allowlist, text only ---------------- */
  const out = q("[data-tout]");
  const form = q<HTMLFormElement>("[data-tform]");
  const input = q<HTMLInputElement>("#tin");
  const history: string[] = [];
  let hi = 0;
  const print = (text: string, cls: string) => {
    if (!out) return;
    out.append(h("div", cls, text || " "));
    while (out.childElementCount > 300) out.firstElementChild?.remove();
  };
  const cfg = readLiveConfig();
  cfg.terminal.greeting.forEach((l) => print(l, "m"));
  async function run(raw: string) {
    const cmd = raw.trim().replace(/\s+/g, " ").slice(0, 120);
    if (!cmd || !out) return;
    history.push(cmd);
    hi = history.length;
    if (cmd === "clear") {
      out.replaceChildren();
      return;
    }
    print(`$ ${cmd}`, "e");
    const reply = await source.terminal(cmd);
    reply.lines.forEach((l) => print(l, reply.kind === "ok" ? "m" : "x"));
    out.scrollTop = out.scrollHeight;
  }
  // Commands run one at a time, so each answer prints under its own command.
  let queue: Promise<void> = Promise.resolve();
  const enqueue = (cmd: string) => {
    queue = queue.then(() => run(cmd)).catch(() => {});
  };
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!input) return;
    enqueue(input.value);
    input.value = "";
  });
  input?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && hi > 0) {
      e.preventDefault();
      input.value = history[--hi] ?? "";
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      hi = Math.min(history.length, hi + 1);
      input.value = history[hi] ?? "";
    }
  });
  root.querySelector(".chips")?.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("button[data-cmd]");
    if (b?.dataset.cmd) enqueue(b.dataset.cmd);
  });

  /* ---------------- Scheduling ---------------- */
  let inView = true;
  new IntersectionObserver(
    (es) => {
      inView = es.some((e) => e.isIntersecting);
      root.classList.toggle("paused", !inView);
    },
    { rootMargin: "100px 0px" },
  ).observe(root);
  const active = () => inView && !document.hidden;

  async function pollCluster() {
    const c = await source.cluster();
    renderCluster(c);
    followChaos(c);
    synced();
    if (chaosRun) setTimeout(() => void pollCluster(), 400);
  }
  let deliveryAt = 0;
  async function refresh(tab: TabKey) {
    if (tab === "cluster" && !chaosRun) await pollCluster();
    if (tab === "delivery" && Date.now() - deliveryAt > 30_000) {
      deliveryAt = Date.now();
      renderDelivery(await source.delivery());
      synced();
    }
    if (tab === "traffic") {
      renderTraffic(await source.traffic());
      synced();
    }
    if (tab === "data") {
      renderData(await source.data());
      synced();
    }
  }

  shell.onChange((tab) => void refresh(tab));
  await refresh(shell.current());
  if (shell.current() !== "cluster") await pollCluster();
  if (chaosBtn) {
    const off = source.kind === "snapshot" || (source.kind === "live" && !cfgHasTurnstile());
    chaosBtn.disabled = off;
    if (off && source.kind === "live") setText(chaosNote, t("chaosOff"));
  }

  setInterval(() => {
    if (active() && shell.current() !== "traffic") void refresh(shell.current());
  }, 2000);
  setInterval(() => {
    if (active() && shell.current() === "traffic") void refresh("traffic");
  }, 1300);
}
