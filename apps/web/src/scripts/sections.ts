/**
 * The home page sections below the services (sections.html in the v2 mockups):
 *   - the tool strip pauses while it is off screen or the tab is hidden
 *   - Ways to work: a segmented control that behaves as tabs
 *   - Selected work: one card open at a time
 *   - FAQ: <details> that ease open and closed
 * Every section is complete as plain HTML; this only adds behaviour on top.
 */
import { whileVisible } from "./while-visible";

const finePointer = () => matchMedia("(hover: hover) and (pointer: fine)").matches;

export function initSections(): void {
  initStrip();
  initWays();
  initWork();
  initFaq();
}

function initStrip(): void {
  const strip = document.querySelector<HTMLElement>("[data-strip]");
  if (!strip) return;
  strip.dataset.paused = "";
  whileVisible(
    strip,
    () => delete strip.dataset.paused,
    () => (strip.dataset.paused = ""),
  );
}

/* Ways to work. Tabs with automatic activation: arrows, Home and End move and select. The
   indicator moves by whole option widths (the options share the row equally). The panel that
   leaves slides away from the one that arrives, so forward reads as forward. */
function initWays(): void {
  const root = document.querySelector<HTMLElement>("[data-ways]");
  const seg = root?.querySelector<HTMLElement>("[data-seg]");
  const ind = seg?.querySelector<HTMLElement>("[data-ind]");
  if (!root || !seg || !ind) return;
  const tabs = [...seg.querySelectorAll<HTMLButtonElement>("[role=tab]")];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls") ?? ""));
  let cur = 0;

  const pick = (i: number) => {
    cur = i;
    tabs.forEach((t, k) => {
      t.setAttribute("aria-selected", String(k === i));
      t.tabIndex = k === i ? 0 : -1;
    });
    panels.forEach((p, k) => {
      if (!p) return;
      p.classList.toggle("on", k === i);
      p.classList.toggle("back", k < i);
      p.inert = k !== i;
    });
    ind.style.transform = `translateX(${i * 100}%)`;
  };

  tabs.forEach((t, i) => t.addEventListener("click", () => pick(i)));
  seg.addEventListener("keydown", (e) => {
    const n = tabs.length;
    const next =
      e.key === "ArrowRight"
        ? (cur + 1) % n
        : e.key === "ArrowLeft"
          ? (cur + n - 1) % n
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? n - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    pick(next);
    tabs[next]?.focus();
  });
  // The first state lands without motion.
  ind.style.transition = "none";
  pick(0);
  void ind.offsetWidth;
  ind.style.transition = "";
}

/* Selected work. On wide screens one card is open; clicking a closed card (or Enter or Space on
   its title) opens it, and on a mouse, resting on a card for a moment opens it too. Below 960px
   every card is open. Closed cards' details are inert, so Tab skips links that cannot be seen. */
function initWork(): void {
  const root = document.querySelector<HTMLElement>("[data-works]");
  if (!root) return;
  const cards = [...root.querySelectorAll<HTMLElement>("[data-work]")];
  const wide = matchMedia("(min-width: 961px)");
  let open = Math.max(
    0,
    cards.findIndex((c) => c.classList.contains("open")),
  );

  const render = () => {
    cards.forEach((card, i) => {
      const on = !wide.matches || i === open;
      card.classList.toggle("open", wide.matches && i === open);
      card.querySelector("h3 button")?.setAttribute("aria-expanded", String(on));
      const more = card.querySelector<HTMLElement>(".more");
      if (more) more.inert = !on;
    });
  };
  const show = (i: number) => {
    if (i === open) return;
    open = i;
    render();
  };

  cards.forEach((card, i) => {
    card.querySelector("h3 button")?.addEventListener("click", () => show(i));
    // Hover intent: a pointer sweeping across the row does not open every card on the way.
    let timer = 0;
    card.addEventListener("pointerenter", () => {
      if (!finePointer() || !wide.matches) return;
      timer = window.setTimeout(() => show(i), 90);
    });
    card.addEventListener("pointerleave", () => window.clearTimeout(timer));
  });
  wide.addEventListener("change", render);
  render();
}

/* FAQ. The answer's grid row eases from 0 to its height. Opening sets `open` first and then
   lets the row grow; closing shrinks the row and removes `open` once it is shut. A second click
   mid-way reverses it from where it is. Reduced motion: native open and close. */
function initFaq(): void {
  const root = document.querySelector<HTMLElement>("[data-faq]");
  if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const CLOSE_MS = 300;

  for (const d of root.querySelectorAll("details")) {
    const summary = d.querySelector("summary");
    if (!summary) continue;
    let timer = 0;
    summary.addEventListener("click", (e) => {
      e.preventDefault();
      window.clearTimeout(timer);
      if (d.open && !d.classList.contains("shut")) {
        d.classList.add("shut");
        timer = window.setTimeout(() => {
          d.open = false;
          d.classList.remove("shut");
        }, CLOSE_MS);
        return;
      }
      if (!d.open) {
        d.classList.add("shut");
        d.open = true;
        // Commit the closed row before letting it grow.
        void d.offsetHeight;
      }
      d.classList.remove("shut");
    });
  }
}
