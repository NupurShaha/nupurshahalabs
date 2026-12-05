/**
 * Stage controller for the isometric drawing (src/lib/stage-scene.ts), ported from the v2
 * mockup's M.stage(). The drawing is server rendered finished; this builds it layer by layer.
 *
 * - set(n): show layers [0, n) at once.
 * - build(a, b, pace, own): animate layers a to b with WAAPI build-ins (pods arrive with shrinking
 *   gaps, the first ones lead). Layers below `own` belong to steps the visitor scrolled past and
 *   catch up quickly, so the step's own layers never wait. Returns the total time in ms.
 *   Build-ins animate from 0 to the element's own opacity (implicit end keyframe), so a part that
 *   is dimmed by focus() builds in dimmed instead of flashing at full strength.
 * - focus(ch): dim everything except a step's parts; with the camera on, ease #cam onto them.
 * - play(ch): the short story for steps 3 to 5 (deploy token, tunnel packet and blocked request,
 *   pod killed and replaced).
 * - ambient(on): the finished platform's loop (traffic through the tunnel, a deploy).
 * - clear(): stop every story and loop and reset what they touched.
 *
 * Reduced motion: build() is set(), and there are no stories and no ambient loop.
 * Only transform, opacity and stroke-dashoffset animate.
 */

type Styled = SVGGraphicsElement & ElementCSSInlineStyle;

/** Layers in build order. `pods` adds every pod; `labels` adds the text labels of a chapter. */
const LAYERS: { ids?: string[]; pods?: true; labels?: number }[] = [
  { ids: ["vcn", "sub", "lvcn", "lsub"] },
  { ids: ["node", "lmach"] },
  { ids: ["ns0", "ns1", "ns2", "ns3", "nl0", "nl1", "nl2", "nl3"] },
  { pods: true },
  { ids: ["st0", "st1", "st2", "st3", "stl0", "stl1", "stl2", "stl3", "pipe", "largo"] },
  { ids: ["cloud", "tun"], labels: 4 },
  { ids: ["scr", "chart", "lprom"] },
  { ids: ["tag"] },
];
/** Layers shown at each step: -1 and 0 (landing, orientation) show none, 7 shows all. */
export const UPTO = [0, 2, 4, 5, 6, 7, 8, 8] as const;

/** The parts each step keeps at full strength. PODS is every pod, CH4 the edge labels. */
const FOCUS: Record<number, string[]> = {
  1: ["vcn", "sub", "node", "lvcn", "lsub", "lmach"],
  2: ["node", "ns0", "ns1", "ns2", "ns3", "nl0", "nl1", "nl2", "nl3", "PODS"],
  3: [
    "st0",
    "st1",
    "st2",
    "st3",
    "stl0",
    "stl1",
    "stl2",
    "stl3",
    "pipe",
    "largo",
    "g1",
    "w2",
    "wnew",
    "tok",
  ],
  4: ["cloud", "tun", "CH4", "bad", "pk1", "pk2", "w1", "s1", "s2"],
  5: ["scr", "chart", "lprom", "o1", "w3", "al1", "al2", "PODS"],
  6: ["tag", "node", "lmach", "ns0", "ns1", "ns2", "ns3", "PODS"],
};
/** Camera per step, in drawing units: centre x, y and scale. Index 0 is step 1. */
const CAMERA = [
  { x: 500, y: 400, s: 1.05 },
  { x: 500, y: 330, s: 1.25 },
  { x: 770, y: 250, s: 1.35 },
  { x: 330, y: 270, s: 1.35 },
  { x: 340, y: 480, s: 1.2 },
  { x: 740, y: 520, s: 1.25 },
  { x: 500, y: 385, s: 1 },
];
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const DRAWN = new Set(["vcn", "sub", "pipe"]);
/** Pace for catch-up layers (steps the visitor scrolled past). */
const CATCH_UP = 0.4;

export interface Stage {
  set(n: number): void;
  build(a: number, b: number, pace?: number, own?: number): number;
  focus(ch: number): void;
  play(ch: number): void;
  ambient(on: boolean): void;
  clear(): void;
  readonly built: number;
}

/** Move `el` along `path` over `dur` ms. Returns a cancel function. */
function along(path: SVGPathElement, el: Element, dur: number, onDone?: () => void): () => void {
  const len = path.getTotalLength();
  const t0 = performance.now();
  let raf = 0;
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / dur);
    const p = path.getPointAtLength(len * k);
    el.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
    if (k < 1) raf = requestAnimationFrame(step);
    else onDone?.();
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

export function createStage(svg: SVGSVGElement, opts: { camera: boolean; reduce: boolean }): Stage {
  const $ = <E extends Element = Styled>(id: string): E => {
    const el = svg.querySelector<E>(`#${id}`);
    if (!el) throw new Error(`Stage element #${id} missing`);
    return el;
  };
  const cam = $("cam");
  const ghost = $("ghost");
  const podEls = [...svg.querySelectorAll<Styled>("g.pod")];
  const ch4 = [...svg.querySelectorAll<Styled>('text[data-ch="4"]')];
  const layerEls: Styled[][] = LAYERS.map((L) => [
    ...(L.ids ?? []).map((id) => $(id)),
    ...(L.pods ? podEls : []),
    ...(L.labels ? [...svg.querySelectorAll<Styled>(`text[data-ch="${L.labels}"]`)] : []),
  ]);
  const camParts = [...cam.children] as Styled[];
  const pipe = $<SVGPathElement>("pipe");
  const tun = $<SVGPathElement>("tun");
  const [pk1, pk2, tok, bad, w2, w3, wnew, al1, al2] = [
    "pk1",
    "pk2",
    "tok",
    "bad",
    "w2",
    "w3",
    "wnew",
    "al1",
    "al2",
  ].map((id) => $(id)) as [Styled, Styled, Styled, Styled, Styled, Styled, Styled, Styled, Styled];

  let built = LAYERS.length;
  let timers: number[] = [];
  let stops: (() => void)[] = [];
  /** Animations started by stories and the loop (never the build-ins), so clear() stops only them. */
  let anims: Animation[] = [];
  const story = (el: Element, k: Keyframe[], o: KeyframeAnimationOptions) =>
    anims.push(el.animate(k, o));
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
  const show = (el: Styled, on: boolean) => (el.style.opacity = on ? "1" : "0");

  function clear() {
    timers.forEach(clearTimeout);
    timers = [];
    stops.forEach((s) => s());
    stops = [];
    anims.forEach((a) => a.cancel());
    anims = [];
    for (const el of [pk1, pk2, tok, bad, al1, al2, wnew]) show(el, false);
    w2.style.opacity = "";
    w3.classList.remove("dead");
  }

  function set(n: number) {
    built = n;
    layerEls.forEach((els, i) => els.forEach((e) => e.classList.toggle("off", i >= n)));
    ghost.classList.toggle("off", n >= 4);
  }

  function build(a: number, b: number, base = 1, own = a) {
    if (opts.reduce) {
      set(b);
      return 0;
    }
    let t = 0;
    for (let i = a; i < b; i++) {
      const pace = i < own ? base * CATCH_UP : base;
      let k = 0;
      for (const el of layerEls[i] ?? []) {
        el.classList.remove("off");
        const isLabel = el.tagName === "text";
        let delay = t;
        if (el.classList.contains("pod")) {
          // Shrinking gaps: the first pods lead, the rest arrive together.
          delay = t + Math.round(260 * pace * (1 - (1 - Math.min(k, 8) / 8) ** 2));
          k++;
        }
        if (isLabel) delay = t + 220 * pace;
        if (DRAWN.has(el.id) && el instanceof SVGPathElement) {
          const len = el.getTotalLength();
          el.animate(
            [
              { strokeDasharray: `${len} ${len}`, strokeDashoffset: len },
              { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 },
            ],
            { duration: 620 * pace, delay, easing: "linear", fill: "backwards" },
          );
        } else if (isLabel || el.id === "tun" || el.id === "scr") {
          el.animate([{ opacity: 0 }], {
            duration: 320 * pace,
            delay,
            easing: "ease",
            fill: "backwards",
          });
        } else {
          el.animate(
            [{ opacity: 0, transform: "translateY(-22px)" }, { transform: "translateY(0)" }],
            { duration: 560 * pace, delay, easing: EASE_OUT, fill: "backwards" },
          );
        }
      }
      t += (i === 3 ? 420 : 240) * pace;
    }
    built = b;
    if (b >= 4) later(() => ghost.classList.add("off"), t);
    return t + 560 * base;
  }

  function focus(ch: number) {
    const keep = new Set<Element>();
    for (const id of FOCUS[ch] ?? []) {
      if (id === "PODS") podEls.forEach((p) => keep.add(p));
      else if (id === "CH4") ch4.forEach((t) => keep.add(t));
      else keep.add($(id));
    }
    const dimming = ch >= 1 && ch < 7 && keep.size > 0;
    for (const el of camParts) el.classList.toggle("dim", dimming && !keep.has(el));
    if (!opts.camera) {
      cam.style.transform = "";
      return;
    }
    const c = CAMERA[(ch >= 1 && ch <= 7 ? ch : 7) - 1] ?? { x: 500, y: 385, s: 1 };
    cam.style.transform = `translate(500px,385px) scale(${c.s}) translate(${-c.x}px,${-c.y}px)`;
  }

  /** Step 3: a token runs down the pipeline and the web pod rolls to the new version. */
  function deploy() {
    show(tok, true);
    stops.push(
      along(pipe, tok, 2200, () => {
        show(tok, false);
        show(w2, false);
        show(wnew, true);
        story(
          wnew,
          [
            { transform: "translateY(-12px)", opacity: 0 },
            { transform: "none", opacity: 1 },
          ],
          {
            duration: 420,
            easing: EASE_OUT,
          },
        );
      }),
    );
  }
  /** A request packet through the tunnel. */
  function packet(pk: Styled) {
    show(pk, true);
    stops.push(along(tun, pk, 2600, () => show(pk, false)));
  }
  const stories: Record<number, () => void> = {
    3: deploy,
    4() {
      packet(pk1);
      // A bad request reaches the edge and bounces off.
      bad.style.opacity = "";
      story(
        bad,
        [
          { transform: "translate(20px,96px)", opacity: 0 },
          { transform: "translate(78px,128px)", opacity: 1, offset: 0.55 },
          { transform: "translate(60px,118px)", opacity: 1, offset: 0.75 },
          { transform: "translate(52px,112px)", opacity: 0 },
        ],
        { duration: 1500, delay: 500, easing: EASE_OUT, fill: "both" },
      );
    },
    5() {
      w3.classList.add("dead");
      show(al1, true);
      later(() => {
        w3.classList.remove("dead");
        story(
          w3,
          [
            { opacity: 0, transform: "translateY(-12px)" },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: 480,
            easing: EASE_OUT,
          },
        );
        show(al1, false);
        show(al2, true);
      }, 1600);
    },
  };

  function play(ch: number) {
    clear();
    if (opts.reduce) return;
    stories[ch]?.();
  }

  let loopOn = false;
  function ambient(on: boolean) {
    if (on === loopOn) return;
    loopOn = on;
    clear();
    if (!on || opts.reduce) return;
    const cycle = () => {
      if (!loopOn) return;
      packet(pk1);
      later(() => loopOn && packet(pk2), 1300);
      later(() => loopOn && deploy(), 900);
      later(() => {
        show(wnew, false);
        w2.style.opacity = "";
      }, 5200);
      later(cycle, 6400);
    };
    cycle();
  }

  // The drawing ships finished; start from the mockup's resting state (old web pod, no stories).
  clear();
  return {
    set,
    build,
    focus,
    play,
    ambient,
    clear,
    get built() {
      return built;
    },
  };
}
