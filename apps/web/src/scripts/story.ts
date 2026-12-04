/**
 * Scroll story island. No libraries: scroll position scrubs the server-rendered drawing.
 * progress() sums each chapter's clamped progress past a reading line; render(p) sets opacity,
 * transform and stroke-dashoffset. Ported from the approved prototype.
 */
import { readLiveConfig } from "./live-config";

interface StoryData {
  terminals: Record<string, string[]>;
  idle: [string, string];
  healthFallback: string;
  notes: { mock: string; snapshot: string; live: string };
}

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function initStory(): void {
  const root = document.querySelector<HTMLElement>(".story");
  const S = document.getElementById("scene") as SVGSVGElement | null;
  const T = document.getElementById("term");
  if (!root || !S || !T) return;
  const data = JSON.parse(root.dataset.story ?? "{}") as StoryData;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const byId = <E extends Element = SVGGraphicsElement>(id: string) => {
    const el = S.querySelector<E>(`#${id}`);
    if (!el) throw new Error(`Stage element #${id} missing`);
    return el as unknown as E;
  };
  type Styled = SVGElement & ElementCSSInlineStyle;
  const show = (e: Styled, t: number, dy = 0) => {
    e.style.opacity = String(t);
    e.style.transform = dy ? `translate(0px,${(dy * (1 - t)).toFixed(1)}px)` : "";
  };

  const draws: Record<string, { e: SVGPathElement; L: number }> = {};
  for (const id of ["vcn", "sub", "pipe", "tun", "spark"]) {
    const e = byId<SVGPathElement>(id);
    const L = e.getTotalLength();
    draws[id] = { e, L };
    e.style.strokeDasharray = String(L);
  }
  const draw = (id: string, t: number) => {
    const d = draws[id];
    if (!d) return;
    d.e.style.strokeDashoffset = String(d.L * (1 - t));
    if (id === "tun") d.e.style.strokeDasharray = t >= 1 ? "5 6" : String(d.L);
  };
  const at = (id: string, f: number) => {
    const d = draws[id];
    if (!d) return { x: 0, y: 0 };
    return d.e.getPointAtLength(d.L * f);
  };

  const podEls = [...S.querySelectorAll<Styled>("g.pod")];
  const order = podEls.map((e) => e.id);
  const idx = (id: string) => order.indexOf(id);
  const nsEls = [0, 1, 2, 3].map((i) => byId<Styled>(`ns${i}`));
  const stations = [0, 1, 2, 3].map((i) => byId<Styled>(`st${i}`));
  const labels = [...S.querySelectorAll<SVGTextElement>(".lb")];
  const el = {
    node: byId<Styled>("node"),
    w2: byId<Styled>("w2"),
    w3: byId<Styled>("w3"),
    wnew: byId<Styled>("wnew"),
    tok: byId<Styled>("tok"),
    bad: byId<Styled>("bad"),
    pk: [byId<Styled>("pk1"), byId<Styled>("pk2")],
    cloud: byId<Styled>("cloud"),
    scr: byId<Styled>("scr"),
    chart: byId<Styled>("chart"),
    tag: byId<Styled>("tag"),
    ghost: byId<Styled>("ghost"),
    ghost2: byId<Styled>("ghost2"),
  };
  const secs = [...root.querySelectorAll<HTMLElement>(".ch")];

  // Terminal: keep line elements and update their text, never rebuild the markup.
  let healthText = data.healthFallback;
  const setTerm = (lines: { text: string; cls: string }[]) => {
    lines.forEach((line, i) => {
      let row = T.children[i] as HTMLElement | undefined;
      if (!row) {
        row = document.createElement("div");
        T.appendChild(row);
      }
      if (row.textContent !== line.text) row.textContent = line.text;
      if (row.className !== line.cls) row.className = line.cls;
    });
    while (T.children.length > lines.length) T.lastElementChild?.remove();
  };
  const lineCls = (s: string) => (s.startsWith("$ ") ? "" : "d");

  let loopOn = false;
  let P0 = -1;

  function render(p: number) {
    // Decide the finale loop first, so leaving it hands the packets back to scroll in this frame.
    loopOn = p >= 6.4 && !reduce;
    draw("vcn", easeOut(seg(p, 0.05, 0.4)));
    draw("sub", easeOut(seg(p, 0.25, 0.55)));
    show(el.node, easeOut(seg(p, 0.45, 0.8)), 18);
    nsEls.forEach((e, i) => show(e, easeOut(seg(p, 1 + i * 0.08, 1.3 + i * 0.08)), -14));
    podEls.forEach((e, j) => {
      if (e.id === "w2" || e.id === "w3") return;
      show(e, easeOut(seg(p, 1.3 + j * 0.035, 1.5 + j * 0.035)), -22);
    });
    const w2a = easeOut(seg(p, 1.3 + idx("w2") * 0.035, 1.55));
    const roll = easeOut(seg(p, 2.78, 2.95));
    show(el.w2, w2a * (1 - roll), -22);
    show(el.wnew, roll, -22);
    stations.forEach((e, i) => show(e, easeOut(seg(p, 2 + i * 0.05, 2.2 + i * 0.05)), -10));
    draw("pipe", seg(p, 2.15, 2.4));

    const tk = seg(p, 2.35, 2.8);
    if (tk > 0 && tk < 1 && !loopOn) {
      const q = at("pipe", 1 - (1 - tk) ** 2);
      el.tok.setAttribute("transform", `translate(${q.x.toFixed(1)},${q.y.toFixed(1)}) rotate(45)`);
      el.tok.style.opacity = "1";
    } else if (!loopOn) el.tok.style.opacity = "0";

    show(el.cloud, easeOut(seg(p, 3, 3.2)), -10);
    draw("tun", seg(p, 3.1, 3.45));
    const b = seg(p, 3.5, 3.9);
    if (b > 0 && b < 1) {
      const k = b < 0.5 ? b * 2 : 2 - b * 2;
      el.bad.setAttribute("transform", `translate(${20 + k * 95},${60 + k * 60})`);
      el.bad.style.opacity = String(b < 0.5 ? 1 : 1 - (b - 0.5) * 2);
    } else el.bad.style.opacity = "0";

    const pk = p >= 3.45 && p < 4.2 ? ((p - 3.45) * 2.2) % 1 : -1;
    if (!loopOn) {
      el.pk.forEach((e, i) => {
        const f = pk < 0 ? -1 : (pk + i * 0.5) % 1;
        if (f < 0) {
          e.style.opacity = "0";
          return;
        }
        const q = at("tun", f);
        e.setAttribute("cx", String(q.x));
        e.setAttribute("cy", String(q.y));
        e.style.opacity = "1";
      });
    }

    show(el.scr, easeOut(seg(p, 4, 4.25)));
    show(el.chart, easeOut(seg(p, 4.15, 4.35)), 12);
    draw("spark", easeOut(seg(p, 4.25, 4.5)));
    const dead = p >= 4.45 && p < 4.72;
    const gone = seg(p, 4.6, 4.7);
    const back = easeOut(seg(p, 4.75, 4.9));
    el.w3.classList.toggle("dead", dead);
    const w3in = easeOut(seg(p, 1.3 + idx("w3") * 0.035, 1.5 + idx("w3") * 0.035));
    show(el.w3, p < 4.6 ? w3in : p < 4.75 ? 1 - gone : back, p >= 4.75 ? -22 : 0);
    show(el.tag, easeOut(seg(p, 5.05, 5.3)), 10);
    el.ghost.style.opacity = String(0.55 * (1 - seg(p, 1.4, 2)));
    el.ghost2.style.opacity = String(0.55 * (1 - seg(p, 1.6, 2.2)));

    const cur = Math.min(7, Math.max(1, Math.floor(p) + 1));
    labels.forEach((l) => {
      const c = Number(l.dataset.ch);
      const t = seg(p, c - 1 + 0.35, c - 1 + 0.55);
      let o = t * (c === cur || c === 2 || p >= 6.5 ? 1 : 0.45);
      if (l.id === "al1") o = p >= 4.45 && p < 4.75 ? 1 : 0;
      if (l.id === "al2") o = p >= 4.85 && p < 5.6 ? 1 : 0;
      l.style.opacity = String(o);
    });
    secs.forEach((s) => s.classList.toggle("on", Number(s.dataset.k) === cur && p > 0));

    // Terminal for the current chapter, typed by scroll progress.
    if (p <= 0.02) {
      setTerm([
        { text: data.idle[0], cls: "" },
        { text: data.idle[1], cls: "d" },
        { text: "", cls: "c" },
      ]);
    } else {
      const lines = (data.terminals[String(cur)] ?? []).map((l) =>
        l.replace("{health}", healthText),
      );
      const t = clamp(p - (cur - 1));
      const n = lines.length;
      const shown = t * n * 1.15;
      const out: { text: string; cls: string }[] = [];
      for (let i = 0; i < n; i++) {
        const line = lines[i] ?? "";
        if (i < Math.floor(shown)) out.push({ text: line, cls: lineCls(line) });
        else if (i === Math.floor(shown)) {
          out.push({ text: line.slice(0, Math.round((shown % 1) * line.length)), cls: "c" });
          break;
        }
      }
      setTerm(out);
    }
    setLoop(loopOn);
  }

  function progress() {
    const line = innerHeight * (innerWidth <= 900 ? 0.78 : 0.6);
    let p = 0;
    for (const s of secs) {
      const r = s.getBoundingClientRect();
      p += clamp((line - r.top) / r.height);
    }
    return p;
  }

  let raf = 0;
  const tick = () => {
    raf = 0;
    const p = reduce ? 7 : progress();
    if (Math.abs(p - P0) > 0.0005) {
      P0 = p;
      render(p);
    }
  };

  // Finale loop: packets along the tunnel and the pipeline token. Runs only while visible.
  const stage = root.querySelector(".stage");
  let visible = true;
  let loopRaf = 0;
  const t0 = performance.now();
  function loop(now: number) {
    loopRaf = 0;
    if (!loopOn || !visible || document.hidden) return;
    const c = ((now - t0) / 2400) % 1;
    el.pk.forEach((e, i) => {
      const f = (c + i * 0.5) % 1;
      const q = at("tun", f);
      e.setAttribute("cx", q.x.toFixed(1));
      e.setAttribute("cy", q.y.toFixed(1));
      e.style.opacity = String(f < 0.08 ? f / 0.08 : f > 0.92 ? (1 - f) / 0.08 : 1);
    });
    const r = ((now - t0) / 6000) % 1;
    if (r < 0.45) {
      const q = at("pipe", 1 - (1 - r / 0.45) ** 2);
      el.tok.setAttribute("transform", `translate(${q.x.toFixed(1)},${q.y.toFixed(1)}) rotate(45)`);
      el.tok.style.opacity = String(r < 0.03 ? r / 0.03 : 1);
    } else el.tok.style.opacity = "0";
    loopRaf = requestAnimationFrame(loop);
  }
  function setLoop(on: boolean) {
    loopOn = on;
    if (on && visible && !document.hidden && !loopRaf) loopRaf = requestAnimationFrame(loop);
  }
  if (stage) {
    new IntersectionObserver((es) => {
      visible = es[0]?.isIntersecting ?? true;
      setLoop(loopOn);
    }).observe(stage);
  }
  document.addEventListener("visibilitychange", () => setLoop(loopOn));

  addEventListener(
    "scroll",
    () => {
      if (!raf) raf = requestAnimationFrame(tick);
    },
    { passive: true },
  );
  addEventListener("resize", () => {
    P0 = -1;
    tick();
  });
  // Chapters dim and light up with scroll. With reduced motion the story is pinned to its
  // finished state, so every chapter stays at full contrast.
  if (!reduce) root.classList.add("is-live");
  tick();
  S.classList.add("ready");

  initLiveTiles(root, data, (text) => {
    healthText = text;
    P0 = -1;
    tick();
  });
}

/** Chapter 7 tiles and the drawing's p95 label. Loads the data module only when it is near. */
function initLiveTiles(root: HTMLElement, data: StoryData, onHealth: (text: string) => void) {
  const tiles = root.querySelector<HTMLElement>("[data-live-tiles]");
  const note = root.querySelector<HTMLElement>("[data-live-note]");
  const sparkv = document.getElementById("sparkv");
  if (!tiles) return;
  const set = (key: string, value: string) => {
    const b = tiles.querySelector<HTMLElement>(`[data-tile="${key}"]`);
    if (b && b.textContent !== value) b.textContent = value;
  };
  const since = (ts: number) => {
    const min = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (min < 60) return `${min} min`;
    const h = Math.round(min / 60);
    if (h < 48) return `${h} ${h === 1 ? "hour" : "hours"}`;
    return `${Math.round(h / 24)} days`;
  };

  let timer = 0;
  let near = false;
  const visible = new Set<Element>();
  const io = new IntersectionObserver(
    async (es) => {
      es.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      near = visible.size > 0;
      if (!near || timer) return;
      timer = -1;
      const { liveSource } = await import("../lib/live");
      const source = await liveSource(readLiveConfig());
      if (note && source.kind !== "mock") {
        const when = source.asOf
          ? new Date(source.asOf).toLocaleString("en-US", {
              dateStyle: "medium",
              timeStyle: "short",
            })
          : "";
        note.textContent =
          source.kind === "live" ? data.notes.live : data.notes.snapshot.replace("{time}", when);
      }
      const refresh = async () => {
        if (!near || document.hidden) return;
        const [health, traffic, delivery] = await Promise.all([
          source.health(),
          source.traffic(),
          source.delivery(),
        ]);
        const minutes = 30 * 24 * 60;
        set("p95", `${traffic.p95Ms} ms`);
        set("uptime", `${(100 - (traffic.budget.usedMin / minutes) * 100).toFixed(2)}%`);
        const [ready = "0", total = "0"] = health.podsReady.split("/");
        set("pods", `${ready} of ${total}`);
        set("deploy", since(delivery.lastDeployTs));
        if (sparkv) sparkv.textContent = `${traffic.p95Ms} ms`;
        onHealth(JSON.stringify(health));
      };
      await refresh();
      timer = window.setInterval(refresh, 5000);
    },
    { rootMargin: "800px 0px" },
  );
  // The drawing's latency chart appears in chapter 5, the tiles in chapter 7.
  io.observe(tiles);
  root.querySelectorAll('.ch[data-k="5"], .ch[data-k="6"]').forEach((ch) => io.observe(ch));
}
