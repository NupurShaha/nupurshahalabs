/**
 * Engineering-drawing annotations for the build story (Hero D). Each step's cards sit in the
 * side margins next to the drawing, with a thin leader line from the card to a named point of
 * the drawing (its drawing-unit position is server rendered in data-at).
 *
 * Choreography per step: the caption leads (story.ts); the cards follow with shrinking gaps;
 * each card's leader line draws from the card to its anchor just after the card starts, and
 * the anchor dot lands as the line arrives. Reduced motion: everything appears at once.
 * Layout is recomputed on resize and when the camera settles, without replaying the motion.
 * Below 1000px the cards and lines are hidden (CSS) and nothing is laid out.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
/** Card start times: the first leads, the rest close in (0, 90, 150 ms). */
const CARD_AT = [0, 90, 150];

export interface Annotations {
  show(step: number): void;
  layout(): void;
}

export function createAnnotations(
  view: HTMLElement,
  svg: SVGSVGElement,
  opts: { reduce: boolean },
): Annotations {
  const lead = view.querySelector<SVGSVGElement>("svg.lead");
  const cam = svg.querySelector<SVGGElement>("#cam");
  const cards = [...view.querySelectorAll<HTMLElement>(".anns .ann")];
  const narrow = matchMedia("(max-width: 1000px)");
  let step = -2;
  let anims: Animation[] = [];

  const onStep = () => cards.filter((c) => Number(c.dataset.step) === step);

  /** Drawing units to pixels inside the view, through the camera's current transform. */
  function toView(x: number, y: number, vr: DOMRect): [number, number] {
    const m = (cam ?? svg).getScreenCTM();
    if (!m) return [0, 0];
    return [m.a * x + m.c * y + m.e - vr.left, m.b * x + m.d * y + m.f - vr.top];
  }

  /** Place the cards and redraw the lines. `animate` plays the entrance (on a step change). */
  function place(animate: boolean) {
    if (!lead) return;
    anims.forEach((a) => a.cancel());
    anims = [];
    lead.replaceChildren();
    const list = onStep();
    if (!list.length || narrow.matches) return;
    const vr = view.getBoundingClientRect();
    const sr = svg.getBoundingClientRect();
    lead.setAttribute("viewBox", `0 0 ${vr.width.toFixed(1)} ${vr.height.toFixed(1)}`);
    list.forEach((el, i) => {
      const left = el.dataset.side === "left";
      const fy = Number(el.dataset.y);
      const [ax = 0, ay = 0] = (el.dataset.at ?? "").split(" ").map(Number);
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const x = left
        ? Math.max(16, sr.left - vr.left - w - 8)
        : Math.min(vr.width - w - 16, sr.right - vr.left + 8);
      const y = Math.max(8, Math.min(vr.height - h - 8, fy * vr.height - h / 2));
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;

      const [px, py] = toView(ax, ay, vr);
      const ex = left ? x + w : x;
      const ey = y + h / 2;
      const kx = left ? ex + 24 : ex - 24;
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute(
        "d",
        `M${ex.toFixed(1)},${ey.toFixed(1)}H${kx.toFixed(1)}L${px.toFixed(1)},${py.toFixed(1)}`,
      );
      path.setAttribute("pathLength", "1");
      const dot = document.createElementNS(SVG_NS, "circle");
      dot.setAttribute("cx", px.toFixed(1));
      dot.setAttribute("cy", py.toFixed(1));
      dot.setAttribute("r", "3.5");
      lead.append(path, dot);

      if (!animate || opts.reduce) return;
      const at = CARD_AT[i] ?? 150 + i * 40;
      // The card rises a little into place; it is positioned by `transform`, so animate the
      // inner offset with `translate` and leave `transform` alone.
      anims.push(
        el.animate(
          [
            { opacity: 0, translate: "0 8px", scale: "0.98" },
            { opacity: 1, translate: "0 0", scale: "1" },
          ],
          { duration: 420, delay: at, easing: EASE_OUT, fill: "backwards" },
        ),
        // The documented stroke draw: the line runs out from the card to the anchor.
        path.animate(
          [
            { strokeDasharray: "1 1", strokeDashoffset: 1 },
            { strokeDasharray: "1 1", strokeDashoffset: 0 },
          ],
          { duration: 500, delay: at + 120, easing: EASE_OUT, fill: "backwards" },
        ),
        dot.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 200,
          delay: at + 500,
          easing: "ease",
          fill: "backwards",
        }),
      );
    });
  }

  let raf = 0;
  const relayout = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => place(false));
  };
  addEventListener("resize", relayout);
  narrow.addEventListener("change", relayout);
  cam?.addEventListener("transitionend", (ev) => {
    if (ev.target === cam && ev.propertyName === "transform") relayout();
  });
  void document.fonts?.ready.then(relayout);

  return {
    show(next: number) {
      if (next === step) return;
      step = next;
      for (const c of cards) c.classList.toggle("on", Number(c.dataset.step) === step);
      cancelAnimationFrame(raf);
      // Placed at once (one layout read per step change), so a card is never painted unplaced.
      place(true);
    },
    layout: relayout,
  };
}
