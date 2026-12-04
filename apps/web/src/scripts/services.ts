/**
 * Stacked service cards. Scroll position drives two things:
 * - covered cards scale down 4% per layer above them (transform only), which builds the deck;
 * - the card in front gets .on, which runs its drawing (paused everywhere else).
 * Work happens only while the section is near the viewport.
 */
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function initServiceStack(): void {
  const section = document.getElementById("services");
  const list = section?.querySelector<HTMLElement>("[data-cards]");
  const index = section?.querySelector<HTMLElement>("[data-svidx]");
  if (!section || !list) return;
  const cards = [...list.children] as HTMLElement[];
  const items = index ? ([...index.children] as HTMLElement[]) : [];
  const N = cards.length;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let tops: number[] = [];
  const measure = () => {
    tops = cards.map((c) => parseFloat(getComputedStyle(c).top) || 0);
  };
  measure();

  let near = false;
  let raf = 0;
  const request = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };

  function update() {
    raf = 0;
    const vh = innerHeight;
    const rs = cards.map((c) => c.getBoundingClientRect().top);
    // How far each card is covered by the next one (0 to 1).
    const cover = rs.map((_, i) =>
      i < N - 1 ? clamp01((vh - (rs[i + 1] ?? 0)) / Math.max(1, vh - (tops[i + 1] ?? 0))) : 0,
    );
    let active = 0;
    rs.forEach((r, i) => {
      if (r < vh * 0.5) active = i;
    });
    cards.forEach((c, i) => {
      let depth = 0;
      for (let j = i; j < N - 1 && j < i + 3; j++) depth += cover[j] ?? 0;
      if (!reduce) {
        const tf = depth > 0.001 ? `scale(${(1 - depth * 0.04).toFixed(4)})` : "";
        if (c.style.transform !== tf) c.style.transform = tf;
      }
      c.classList.toggle("on", (rs[i] ?? 0) < vh * 0.92 && (cover[i] ?? 0) < 0.75);
    });
    items.forEach((li, i) => li.classList.toggle("on", i === active));
    index?.style.setProperty("--p", ((active + 1) / N).toFixed(3));
  }

  new IntersectionObserver(
    (es) => {
      near = es.some((e) => e.isIntersecting);
      if (!near) cards.forEach((c) => c.classList.remove("on"));
      else request();
    },
    { rootMargin: "200px 0px" },
  ).observe(section);
  addEventListener("scroll", () => near && request(), { passive: true });
  addEventListener("resize", () => {
    measure();
    request();
  });

  // The index jumps to a card's resting position in the stack.
  index?.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("button[data-i]");
    if (!b) return;
    const i = Number(b.dataset.i);
    let y = list.getBoundingClientRect().top + scrollY;
    for (let k = 0; k < i; k++) {
      const c = cards[k];
      if (c) y += c.offsetHeight + parseFloat(getComputedStyle(c).marginBottom);
    }
    scrollTo({ top: y - (tops[i] ?? 0) + 2, behavior: reduce ? "auto" : "smooth" });
  });
}
