/**
 * The pinned home story (Hero D). Scroll position inside the story maps to a step:
 *   -1  the landing (landing.ts runs the handover; the stage fades in over its second half)
 *    0  the orientation screen, with the drawing dimmed under it
 *  1-7  the build: UPTO[step] layers of the drawing, a caption, the rail filling per step
 * LAND, ORIENT and STEP are in viewports and match the story height in Story.astro.
 * The drawing itself is driven by stage.ts. No libraries, one passive scroll listener.
 */
import { readLiveConfig } from "./live-config";
import { createStage, UPTO } from "./stage";

interface StoryData {
  camera: boolean;
  notes: { mock: string; snapshot: string; live: string };
}

const LAND = 0.55;
const ORIENT = 0.45;
const STEP = 0.33;
/** Stories for steps 3 to 5 start once the step has settled, so fast scrolling skips them. */
const STORY_DELAY = 800;

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function initStory(): void {
  const rootQ = document.querySelector<HTMLElement>(".story");
  const svg = rootQ?.querySelector<SVGSVGElement>("svg.scene");
  const pin = rootQ?.querySelector<HTMLElement>(".pin");
  const stgQ = rootQ?.querySelector<HTMLElement>(".stg");
  const viewQ = rootQ?.querySelector<HTMLElement>(".view");
  if (!rootQ || !svg || !pin || !stgQ || !viewQ) return;
  // Narrowed once, so the hoisted functions below can use them.
  const root: HTMLElement = rootQ;
  const stg: HTMLElement = stgQ;
  const view: HTMLElement = viewQ;
  const data = JSON.parse(root.dataset.story ?? "{}") as StoryData;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const stage = createStage(svg, { camera: data.camera, reduce });
  stage.set(0);
  const railEls = [...root.querySelectorAll<HTMLAnchorElement>(".rail a")];
  const fills = railEls.map((a) => a.querySelector<HTMLElement>("i"));
  const caps = [...root.querySelectorAll<HTMLElement>(".cap > [data-step]")];
  root.classList.add("is-live");

  const live = initLiveTiles(root, data);

  let cur = -2;
  let storyT = 0;
  let pinSeen = true;

  /** The finished platform's loop runs only on step 7, on screen, in a visible tab. */
  const syncAmbient = () => stage.ambient(cur === 7 && pinSeen && !document.hidden);

  function setStep(i: number) {
    if (i === cur) return;
    cur = i;
    railEls.forEach((a) => a.classList.toggle("on", Number(a.dataset.step) === i));
    for (const c of caps) c.classList.toggle("on", Number(c.dataset.step) === i);
    stg.classList.toggle("live", i >= 0);
    view.classList.toggle("o", i === 0);
    clearTimeout(storyT);
    stage.ambient(false);
    stage.clear();
    live.setNear(i >= 5);
    if (i <= 0) {
      if (stage.built) stage.set(0);
      stage.focus(7);
      return;
    }
    const n = UPTO[i] ?? 0;
    if (n > stage.built) stage.build(stage.built, n);
    else if (n < stage.built) stage.set(n);
    stage.focus(i);
    if (i === 7) syncAmbient();
    else if (i >= 3 && i <= 5)
      storyT = window.setTimeout(() => cur === i && stage.play(i), STORY_DELAY);
  }

  const top = () => root.getBoundingClientRect().top + scrollY;

  let raf = 0;
  function onScroll() {
    raf = 0;
    const vh = innerHeight;
    const y = -root.getBoundingClientRect().top;
    const p0 = clamp(y / (vh * LAND));
    stg.style.opacity = String(clamp((p0 - 0.45) / 0.45));
    const s = (y - vh * (LAND + ORIENT)) / (vh * STEP);
    setStep(p0 < 0.55 ? -1 : s < 0 ? 0 : Math.min(7, Math.floor(s) + 1));
    fills.forEach((f, k) => {
      if (f) f.style.transform = `scaleX(${clamp(s - k).toFixed(3)})`;
    });
  }
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(onScroll);
  };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);

  const go = (at: number) =>
    scrollTo({ top: top() + innerHeight * at, behavior: reduce ? "auto" : "smooth" });
  root.querySelector(".rail")?.addEventListener("click", (ev) => {
    const a = (ev.target as Element).closest<HTMLAnchorElement>("a[data-step]");
    if (!a) return;
    ev.preventDefault();
    go(LAND + ORIENT + STEP * (Number(a.dataset.step) - 1 + 0.2));
  });
  // "See how it's built" and the header's "How it's built": glide to the orientation screen.
  // Without this the link still lands there, on the #build marker.
  document.addEventListener("click", (ev) => {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    const a = (ev.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.hash !== "#build" || url.pathname !== location.pathname) return;
    ev.preventDefault();
    go(LAND + ORIENT * 0.6);
  });

  new IntersectionObserver((es) => {
    pinSeen = es.some((e) => e.isIntersecting);
    syncAmbient();
    live.setSeen(pinSeen);
  }).observe(pin);
  document.addEventListener("visibilitychange", syncAmbient);

  onScroll();
}

/**
 * Step 7's numbers and the drawing's p95 label (step 5). The data module loads only once the
 * story reaches step 5, and polling runs only while the story is on screen at step 5 or later.
 */
function initLiveTiles(root: HTMLElement, data: StoryData) {
  const tiles = root.querySelector<HTMLElement>("[data-live-tiles]");
  const note = root.querySelector<HTMLElement>("[data-live-note]");
  const sparkv = root.querySelector<SVGTextElement>("#sparkv");
  const set = (key: string, value: string) => {
    const b = tiles?.querySelector<HTMLElement>(`[data-tile="${key}"]`);
    if (b && b.textContent !== value) b.textContent = value;
  };
  const since = (ts: number) => {
    const min = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (min < 60) return `${min} min`;
    const h = Math.round(min / 60);
    if (h < 48) return `${h} ${h === 1 ? "hour" : "hours"}`;
    return `${Math.round(h / 24)} days`;
  };

  let near = false;
  let seen = true;
  let started = false;
  let timer = 0;
  let refresh: (() => Promise<void>) | null = null;
  const active = () => near && seen && !document.hidden;

  async function start() {
    started = true;
    const { liveSource } = await import("../lib/live");
    const source = await liveSource(readLiveConfig());
    if (note && source.kind !== "mock") {
      const when = source.asOf
        ? new Date(source.asOf).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
        : "";
      note.textContent =
        source.kind === "live" ? data.notes.live : data.notes.snapshot.replace("{time}", when);
    }
    refresh = async () => {
      if (!active()) return;
      const [traffic, health, delivery] = await Promise.all([
        source.traffic(),
        source.health(),
        source.delivery(),
      ]);
      const minutes = 30 * 24 * 60;
      set("p95", `${traffic.p95Ms} ms`);
      set("uptime", `${(100 - (traffic.budget.usedMin / minutes) * 100).toFixed(2)}%`);
      const [ready = "0", total = "0"] = health.podsReady.split("/");
      set("pods", `${ready} of ${total}`);
      set("deploy", since(delivery.lastDeployTs));
      if (sparkv) sparkv.textContent = `${traffic.p95Ms} ms`;
    };
    sync();
  }
  function sync() {
    if (!active()) {
      clearInterval(timer);
      timer = 0;
      return;
    }
    if (!started) {
      void start();
      return;
    }
    if (!refresh || timer) return;
    void refresh();
    timer = window.setInterval(() => void refresh?.(), 5000);
  }
  document.addEventListener("visibilitychange", sync);

  return {
    setNear(v: boolean) {
      near = v;
      sync();
    },
    setSeen(v: boolean) {
      seen = v;
      sync();
    },
  };
}
