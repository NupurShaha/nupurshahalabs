/**
 * First screen: the "Instances + traffic" background and the scroll handover. Ported from the
 * approved Hero D mockup (combo background). No libraries.
 *
 * - Instances: an ordered grid of hairline tiles around the copy. Autoscaling starts and stops a
 *   few; each service owns the tiles around its node (its pods).
 * - Traffic: the request path runs along the gutters between tiles, from users through the edge
 *   and services to data, and back. Requests travel it with short trails and light the tiles they
 *   pass, responses flow back, a deploy rolls through one service's tiles, and a click sends a
 *   burst that makes the api scale out.
 * - Loops run only while the landing is on screen, not handed over, and the tab is visible.
 *   Reduced motion gets the grid, the path and the packets as a still frame.
 */
import type { CollectionEntry } from "astro:content";
import type { landingNodeKeys } from "../content.config";

type NodeKey = (typeof landingNodeKeys)[number];
type Copy = CollectionEntry<"landing">["data"];

/** Node positions as fractions of the screen, in route order. */
const NODES: readonly [NodeKey, number, number][] = [
  ["users", 0.05, 0.5],
  ["edge", 0.13, 0.17],
  ["gateway", 0.4, 0.12],
  ["api", 0.68, 0.12],
  ["workers", 0.92, 0.24],
  ["queue", 0.93, 0.62],
  ["postgres", 0.72, 0.87],
  ["cache", 0.36, 0.88],
  ["metrics", 0.09, 0.8],
];
const API = NODES.findIndex(([k]) => k === "api");
const NREQ = 7; // requests on the path
const NRES = 5; // responses flowing back
const TRAIL = 9; // points in a request's trail
const TSTEP = 9; // px between trail points
const LAND = 0.55; // viewports of scroll over which the landing hands over
const NS = "http://www.w3.org/2000/svg";

interface Tile {
  x: number;
  y: number;
  o: number;
  k: string;
  el: SVGRectElement;
  lit: boolean;
}
interface Grid {
  P: number;
  T: number;
  ox: number;
  oy: number;
}
interface Packet {
  g: SVGGElement;
  head: SVGCircleElement;
  tr: SVGPathElement | null;
  s: number;
  v: number;
  dir: 1 | -1;
  burst: boolean;
  left: number;
  dead: boolean;
}
type Pt = [number, number];

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Stable pseudo-random value in [0, 1) for a grid position, so the grid looks the same per size. */
const hash = (a: number, b: number) =>
  Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;
const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

export function initLanding(): void {
  const root = document.querySelector<HTMLElement>(".landing");
  // The landing is the first layer of the story's pin; scroll is measured from the story's top.
  const pin = root?.closest<HTMLElement>(".pin");
  const host = root?.closest<HTMLElement>(".story");
  const landIn = root?.querySelector<HTMLElement>(".land-in");
  const land = root?.querySelector<HTMLElement>(".land");
  const cue = root?.querySelector<HTMLElement>(".cue");
  if (!root || !pin || !host || !landIn || !land || !cue) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fleet = root.querySelector<HTMLElement>(".fleet");
  const bg = fleet && root.dataset.landing ? initBackground(root, pin, fleet, reduce) : null;

  // Scroll handover: the copy lifts and fades, the background scales and fades.
  let raf = 0;
  const onScroll = () => {
    raf = 0;
    const vh = innerHeight;
    const y = Math.max(0, -host.getBoundingClientRect().top);
    const p0 = clamp(y / (vh * LAND));
    const e = p0 * p0 * (3 - 2 * p0);
    if (fleet) {
      fleet.style.transform = reduce || !e ? "" : `scale(${(1 + e * 0.35).toFixed(4)})`;
      fleet.style.opacity = String(1 - e);
    }
    landIn.style.transform =
      reduce || !e
        ? ""
        : `translateY(${(-e * 60).toFixed(1)}px) scale(${(1 - e * 0.04).toFixed(4)})`;
    landIn.style.opacity = String(1 - Math.min(1, e * 1.8));
    cue.style.opacity = String(1 - Math.min(1, p0 * 3));
    land.style.visibility = p0 >= 1 ? "hidden" : "";
    const away = y > vh * 0.5;
    root.classList.toggle("is-away", away);
    bg?.setAway(away);
  };
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(onScroll);
  };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  onScroll();
}

function initBackground(root: HTMLElement, pin: HTMLElement, fleet: HTMLElement, reduce: boolean) {
  const copy = JSON.parse(root.dataset.landing ?? "{}") as Copy;
  const instQ = fleet.querySelector<SVGSVGElement>(".bg-inst");
  const trafQ = fleet.querySelector<SVGSVGElement>(".bg-traf");
  if (!instQ || !trafQ) return null;
  // Narrowed once, so the hoisted functions below can use them.
  const inst: SVGSVGElement = instQ;
  const traf: SVGSVGElement = trafQ;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const nodeName = (i: number) => copy.nodes[NODES[i]?.[0] ?? "api"].name;

  let W = 0;
  let H = 0;
  let mx = -999;
  let my = -999;
  let seen = false;
  let away = false;
  let running = false;
  let timers: number[] = [];
  let tRaf = 0;
  let introDone = false;
  let introUntil = 0;
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

  /* ---------- Instances ---------- */
  let tiles: Tile[] = [];
  let grid: Grid = { P: 26, T: 17, ox: 0, oy: 0 };
  let tileAt = new Map<string, Tile>();
  const has = (t: Tile, c: string) => t.el.classList.contains(c);
  const pick = (f: (t: Tile) => boolean) => {
    const c = tiles.filter(f);
    return c[Math.floor(Math.random() * c.length)];
  };

  function buildInst() {
    inst.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const P = W < 700 ? 22 : 26;
    const T = P - 9;
    // Tiles fade in from an empty ellipse around the copy; none behind the scroll cue.
    const cx = W / 2;
    const cy = H * 0.48;
    const rx = Math.min(W * 0.4, 600);
    const ry = Math.min(H * 0.32, 290);
    const ox = (W % P) / 2;
    const oy = (H % P) / 2;
    const found: Omit<Tile, "el">[] = [];
    let h = "";
    for (let y = oy; y < H - T; y += P) {
      for (let x = ox; x < W - T; x += P) {
        const c0 = x + T / 2;
        const c1 = y + T / 2;
        const e = ((c0 - cx) / rx) ** 2 + ((c1 - cy) / ry) ** 2;
        const o = clamp((e - 0.85) / 1.2);
        if (o < 0.08 || (Math.abs(c0 - cx) < 160 && c1 > H - 100)) continue;
        const r = hash(x, y);
        const st = r < 0.035 ? " b" : r < 0.34 ? " u" : "";
        found.push({
          x: c0,
          y: c1,
          o,
          k: `${Math.round((x - ox) / P)},${Math.round((y - oy) / P)}`,
          lit: false,
        });
        h += `<rect class="ti${st}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${T}" height="${T}" rx="3" opacity="${o.toFixed(2)}"/>`;
      }
    }
    inst.innerHTML = h;
    const els = inst.querySelectorAll<SVGRectElement>("rect.ti");
    tiles = found.map((t, i) => ({ ...t, el: els[i] as SVGRectElement }));
    grid = { P, T, ox, oy };
    tileAt = new Map(tiles.map((t) => [t.k, t]));
  }

  function autoscale() {
    for (let k = 0; k < 3; k++) {
      pick((t) => !has(t, "u") && !has(t, "b"))?.el.classList.add("u");
      pick((t) => has(t, "u"))?.el.classList.remove("u");
    }
    const b = pick((t) => has(t, "b"));
    const u = pick((t) => has(t, "u"));
    if (b && u) {
      b.el.classList.replace("b", "u");
      u.el.classList.replace("u", "b");
    }
  }

  const hoverTiles = new Set<Tile>();
  function hoverInst() {
    const R = 120;
    for (const t of hoverTiles) {
      if (Math.hypot(t.x - mx, t.y - my) > R) {
        t.el.classList.remove("h");
        t.el.style.opacity = "";
        hoverTiles.delete(t);
      }
    }
    for (const t of tiles) {
      const d = Math.hypot(t.x - mx, t.y - my);
      if (d < R) {
        t.el.classList.add("h");
        t.el.style.opacity = String(Math.max(t.o, 1 - (d / R) * 0.5));
        hoverTiles.add(t);
      }
    }
  }

  /* ---------- Traffic ---------- */
  let route: Pt[] = [];
  let cum: number[] = [];
  let routeLen = 0;
  let stops: number[] = [];
  let nodePts: Pt[] = [];
  let ndEls: SVGGElement[] = [];
  let pkts: Packet[] = [];
  let pools: Tile[][] = [];
  let touched: [Tile, number][] = [];
  let hotNd: SVGGElement | null = null;
  let pks: SVGGElement | null = null;

  const wrapS = (s: number) => ((s % routeLen) + routeLen) % routeLen;
  function at(s0: number): Pt {
    const s = wrapS(s0);
    let i = 1;
    while (i < cum.length - 1 && (cum[i] ?? 0) < s) i++;
    const a = route[i - 1] ?? [0, 0];
    const b = route[i] ?? a;
    const ca = cum[i - 1] ?? 0;
    const k = (s - ca) / ((cum[i] ?? ca) - ca || 1);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  }

  function packet(s: number, v: number, dir: 1 | -1, burst = false): Packet {
    const g = document.createElementNS(NS, "g");
    let tr: SVGPathElement | null = null;
    if (dir > 0) {
      tr = document.createElementNS(NS, "path");
      tr.setAttribute("class", "tr");
      g.appendChild(tr);
    }
    const head = document.createElementNS(NS, "circle");
    head.setAttribute("class", dir > 0 ? "pk" : "rs");
    head.setAttribute("r", dir > 0 ? "3.2" : "2.2");
    g.appendChild(head);
    pks?.appendChild(g);
    // Wrap the start, so a packet placed behind users does not cross every node on its first frame.
    return {
      g,
      head,
      tr,
      s: wrapS(s),
      v,
      dir,
      burst,
      left: burst ? routeLen : Infinity,
      dead: false,
    };
  }

  function place(p: Packet) {
    const [x, y] = at(p.s);
    p.head.setAttribute("cx", x.toFixed(1));
    p.head.setAttribute("cy", y.toFixed(1));
    if (p.tr) {
      const pts: string[] = [];
      for (let k = 0; k < TRAIL; k++)
        pts.push(
          at(p.s - k * TSTEP)
            .map((n) => n.toFixed(1))
            .join(","),
        );
      p.tr.setAttribute("d", `M${pts.join("L")}`);
    }
  }

  /**
   * The "click anywhere" hint sits next to the users node, which on narrower windows can land on
   * the headline, the lede or the buttons. Then it is left out: the copy always wins.
   */
  function hideHintOverCopy() {
    const hint = traf.querySelector<SVGTextElement>(".hint");
    if (!hint) return;
    const h = hint.getBoundingClientRect();
    const pad = 12;
    const blocks = root.querySelectorAll<HTMLElement>(".land-in > *");
    const hits = [...blocks].some((el) => {
      // The text's own extent, not the block's: a centred headline is a full-width box.
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      return (
        h.right > r.left - pad &&
        h.left < r.right + pad &&
        h.bottom > r.top - pad &&
        h.top < r.bottom + pad
      );
    });
    if (hits) hint.remove();
  }

  function buildTraf() {
    traf.setAttribute("viewBox", `0 0 ${W} ${H}`);
    // Snap every node to a gutter crossing, so the path runs between tiles, never across them.
    const { P, T, ox, oy } = grid;
    const gx0 = ox + T + (P - T) / 2;
    const gy0 = oy + T + (P - T) / 2;
    const sx = (v: number) => gx0 + Math.round((v - gx0) / P) * P;
    const sy = (v: number) => gy0 + Math.round((v - gy0) / P) * P;
    nodePts = NODES.map(([, fx, fy]) => [sx(fx * W), sy(fy * H)]);
    // Right angles only: go across, then down, from each node to the next, and back to users.
    route = [];
    const loop = [...nodePts, nodePts[0] as Pt];
    loop.forEach(([x, y], i) => {
      const prev = loop[i - 1];
      if (prev) route.push([x, prev[1]]);
      route.push([x, y]);
    });
    cum = [0];
    let L = 0;
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1] as Pt;
      const b = route[i] as Pt;
      L += Math.hypot(b[0] - a[0], b[1] - a[1]);
      cum.push(L);
    }
    routeLen = L;
    stops = nodePts.map(([x, y]) => cum[route.findIndex((p) => p[0] === x && p[1] === y)] ?? 0);

    const d = `M${route.map((p) => p.join(",")).join("L")}`;
    const nodes = nodePts
      .map(([x, y], i) => {
        const key = NODES[i]?.[0] ?? "api";
        const [anchor, dx] = x > W / 2 ? ["end", -14] : ["start", 14];
        const hint =
          i === 0 && fine
            ? `<text class="hint" x="${dx}" y="22" text-anchor="${anchor}">${esc(copy.hint)}</text>`
            : "";
        return `<g class="nd" transform="translate(${x} ${y})"><g class="ni"><rect x="-6" y="-6" width="12" height="12" rx="2"/><text class="lb" x="${dx}" y="4" text-anchor="${anchor}">${esc(copy.nodes[key].name)}</text><text class="cap" x="${dx}" y="22" text-anchor="${anchor}">${esc(copy.nodes[key].caption)}</text>${hint}</g></g>`;
      })
      .join("");
    traf.innerHTML = `<path class="rt" d="${d}"/><g class="pks"></g>${nodes}`;
    pks = traf.querySelector<SVGGElement>(".pks");
    ndEls = [...traf.querySelectorAll<SVGGElement>(".nd")];
    hideHintOverCopy();
    // Each service owns the tiles around its node: its pods.
    pools = nodePts.map(([x, y]) =>
      tiles.filter((t) => Math.hypot(t.x - x, t.y - y) < P * 2.7 && t.o > 0.3),
    );
    touched = [];
    hotNd = null;
    pkts = [];
    for (let i = 0; i < NREQ; i++)
      pkts.push(packet((i / NREQ) * routeLen + hash(i, 3) * 90, 130 + hash(i, 7) * 60, 1));
    for (let i = 0; i < NRES; i++)
      pkts.push(packet(((i + 0.5) / NRES) * routeLen, 95 + hash(i, 11) * 30, -1));
    pkts.forEach(place);
    if (!introDone && !reduce) drawIn();
    introDone = true;
  }

  /** First load only: the path draws itself from users round to metrics, each node appears as the
   * line reaches it, then the traffic starts. */
  function drawIn() {
    const D = 1700;
    const rt = traf.querySelector<SVGPathElement>(".rt");
    if (!rt) return;
    const len = rt.getTotalLength();
    introUntil = performance.now() + D * 0.8;
    rt.animate(
      [
        { strokeDasharray: `${len} ${len}`, strokeDashoffset: len },
        { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 },
      ],
      { duration: D, easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
    );
    ndEls.forEach((nd, i) => {
      const ni = nd.firstElementChild as SVGGElement | null;
      if (!ni) return;
      ni.style.transformBox = "fill-box";
      ni.style.transformOrigin = "0 0";
      ni.animate(
        [
          { opacity: 0, transform: "scale(0.6)" },
          { opacity: 1, transform: "none" },
        ],
        {
          duration: 420,
          delay: 250 + ((stops[i] ?? 0) / routeLen) * D * 0.85,
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
          fill: "backwards",
        },
      );
    });
    pks?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 500,
      delay: D * 0.7,
      fill: "backwards",
    });
  }

  function ping(i: number) {
    const p = nodePts[i];
    if (!p) return;
    const rp = document.createElementNS(NS, "circle");
    rp.setAttribute("class", "rp");
    rp.setAttribute("cx", String(p[0]));
    rp.setAttribute("cy", String(p[1]));
    rp.setAttribute("r", "7");
    rp.style.transformBox = "fill-box";
    rp.style.transformOrigin = "center";
    traf.insertBefore(rp, pks);
    rp.animate(
      [
        { transform: "scale(1)", opacity: 0.55 },
        { transform: "scale(3.2)", opacity: 0 },
      ],
      { duration: 850, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
    // Removed on a timer, so ripples never pile up when frames are throttled.
    setTimeout(() => rp.remove(), 900);
  }

  /** Light a node in yellow with a status label for a while. False if it is already lit. */
  function flag(i: number, label: string, ms: number) {
    const nd = ndEls[i];
    const tx = nd?.querySelector(".lb");
    if (!nd || !tx || nd.classList.contains("on")) return false;
    nd.classList.add("on");
    tx.textContent = label.replace("{name}", nodeName(i));
    setTimeout(() => {
      nd.classList.remove("on");
      tx.textContent = nodeName(i);
    }, ms);
    return true;
  }

  /** Tiles light as a request passes between them. */
  function touch(x: number, y: number, t: number) {
    const { P, T, ox, oy } = grid;
    const c0 = Math.round((x - ox - T / 2) / P);
    const r0 = Math.round((y - oy - T / 2) / P);
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        const tile = tileAt.get(`${c0 + dc},${r0 + dr}`);
        if (tile && !tile.lit && Math.hypot(tile.x - x, tile.y - y) < P * 0.8) {
          tile.lit = true;
          tile.el.classList.add("t");
          touched.push([tile, t]);
        }
      }
    }
  }
  function untouchAll() {
    for (const [tile] of touched) {
      tile.lit = false;
      tile.el.classList.remove("t");
    }
    touched = [];
  }

  /** A rolling deploy through one service's tiles, one pod after another. */
  function rollPool(i: number) {
    const pods = (pools[i] ?? []).filter((t) => has(t, "u") || has(t, "b"));
    pods.forEach((t, k) =>
      setTimeout(
        () => {
          t.el.classList.add("n");
          setTimeout(() => t.el.classList.remove("n"), 500);
        },
        120 + k * 110,
      ),
    );
  }

  /** A burst makes the api scale out onto idle tiles, then back in. */
  function scaleOut(i: number) {
    const idle = (pools[i] ?? []).filter((t) => !has(t, "u") && !has(t, "b")).slice(0, 7);
    idle.forEach((t, k) =>
      setTimeout(() => {
        t.el.classList.add("u", "n");
        setTimeout(() => t.el.classList.remove("n"), 420);
      }, k * 90),
    );
    setTimeout(
      () => idle.forEach((t, k) => setTimeout(() => t.el.classList.remove("u"), k * 120)),
      7000,
    );
  }

  function runTraf() {
    let last = performance.now();
    const step = (t: number) => {
      tRaf = 0;
      if (!running) return;
      const dt = Math.min(64, t - last) / 1000;
      last = t;
      if (t > introUntil) {
        for (const p of pkts) {
          const s0 = p.s;
          const ds = p.v * dt * p.dir;
          p.s = wrapS(p.s + ds);
          if (p.dir > 0) {
            stops.forEach((st, i) => {
              const crossed = (s0 < st && p.s >= st) || (p.s < s0 && (st >= s0 || st <= p.s));
              if (!crossed) return;
              ping(i);
              if (p.burst && i === API && flag(API, copy.scalingOut, 2400)) scaleOut(API);
            });
          }
          if (p.burst && (p.left -= Math.abs(ds)) <= 0) p.dead = true;
          place(p);
          if (p.dir > 0) {
            const [x, y] = at(p.s);
            touch(x, y, t);
          }
        }
        pkts = pkts.filter((p) => {
          if (p.dead) p.g.remove();
          return !p.dead;
        });
        while (touched.length && t - (touched[0]?.[1] ?? t) > 300) {
          const [tile] = touched.shift() as [Tile, number];
          tile.lit = false;
          tile.el.classList.remove("t");
        }
      }
      tRaf = requestAnimationFrame(step);
    };
    tRaf = requestAnimationFrame(step);

    const deploy = () => {
      if (!running) return;
      const i = 2 + Math.floor(Math.random() * 6);
      if (flag(i, copy.rollingOut, 2200)) rollPool(i);
      later(deploy, 6000);
    };
    later(deploy, 2600);
    const scale = () => {
      if (!running) return;
      autoscale();
      later(scale, 1500);
    };
    later(scale, 700);
  }

  function burst() {
    traf.classList.add("sent");
    for (let k = 0; k < 6; k++) pkts.push(packet((stops[0] ?? 0) - k * 26, 280 + k * 6, 1, true));
  }

  function hoverTraf() {
    let best: SVGGElement | null = null;
    let bd = 34;
    nodePts.forEach(([x, y], i) => {
      const d = Math.hypot(x - mx, y - my);
      if (d < bd) {
        bd = d;
        best = ndEls[i] ?? null;
      }
    });
    if (best !== hotNd) {
      hotNd?.classList.remove("hot");
      (best as SVGGElement | null)?.classList.add("hot");
      hotNd = best;
    }
  }

  /* ---------- Sizing, running, pointer ---------- */
  function build() {
    W = pin.clientWidth;
    H = pin.clientHeight;
    buildInst();
    buildTraf();
  }
  function stop() {
    if (!running) return;
    running = false;
    timers.forEach(clearTimeout);
    timers = [];
    cancelAnimationFrame(tRaf);
    tRaf = 0;
    untouchAll();
  }
  function sync() {
    if (reduce || !seen || away || document.hidden) stop();
    else if (!running) {
      running = true;
      runTraf();
    }
  }

  pin.addEventListener("click", (e) => {
    if (reduce || away || (e.target as Element).closest("a, button")) return;
    burst();
  });
  if (fine && !reduce) {
    let praf = 0;
    const onPointer = () => {
      praf = 0;
      // The pin also holds the build stage; once handed over, the pointer is over that instead.
      if (away) mx = my = -999;
      hoverInst();
      hoverTraf();
    };
    pin.addEventListener("pointermove", (e) => {
      const r = pin.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      if (!praf) praf = requestAnimationFrame(onPointer);
    });
    pin.addEventListener("pointerleave", () => {
      mx = my = -999;
      if (!praf) praf = requestAnimationFrame(onPointer);
    });
  }
  // Rebuild when the pin really changes size (phones fire resize as the URL bar moves).
  let rt = 0;
  addEventListener("resize", () => {
    clearTimeout(rt);
    rt = window.setTimeout(() => {
      if (pin.clientWidth === W && pin.clientHeight === H) return;
      const was = running;
      stop();
      build();
      if (was) sync();
    }, 150);
  });
  new IntersectionObserver((entries) => {
    seen = entries.some((en) => en.isIntersecting);
    sync();
  }).observe(pin);
  document.addEventListener("visibilitychange", sync);

  build();
  return {
    setAway(v: boolean) {
      if (v === away) return;
      away = v;
      sync();
    },
  };
}
