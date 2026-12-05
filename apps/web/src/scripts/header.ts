/**
 * Header behaviour, all event driven (no loop):
 * - the border shows once the page has scrolled;
 * - a pill slides under the hovered or focused link and rests under the current one;
 * - on the home page, the section crossing the upper part of the viewport sets the current link.
 * - the narrow-screen menu closes when a link in it is chosen or Escape is pressed.
 * Reduced motion is handled in CSS: the pill jumps instead of sliding.
 */

const SCROLLED_AFTER = 8;
/** The spy line: a thin band 40% down the viewport. The section crossing it is the current one. */
const SPY_MARGIN = "-40% 0px -59% 0px";

export function initHeader(): void {
  const header = document.querySelector<HTMLElement>("[data-header]");
  if (!header) return;

  const onScroll = () => header.toggleAttribute("data-at-top", window.scrollY <= SCROLLED_AFTER);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const menu = header.querySelector<HTMLDetailsElement>("[data-menu]");
  if (menu) {
    menu.addEventListener("click", (e) => {
      if (e.target instanceof Element && e.target.closest("a")) menu.open = false;
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menu.open) {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    });
  }

  const nav = header.querySelector<HTMLElement>("nav");
  const pill = header.querySelector<HTMLElement>("[data-nav-pill]");
  if (!nav || !pill) return;
  const links = [...nav.querySelectorAll<HTMLAnchorElement>("a")];

  let target: HTMLAnchorElement | null = null;
  let shown = false;

  const clipFor = (a: HTMLAnchorElement) => {
    const n = nav.getBoundingClientRect();
    const r = a.getBoundingClientRect();
    const px = (v: number) => `${Math.max(0, Math.round(v))}px`;
    return `inset(${px(r.top - n.top)} ${px(n.right - r.right)} ${px(n.bottom - r.bottom)} ${px(r.left - n.left)} round 999px)`;
  };

  /** Place the pill with no slide: used when it appears and when the layout changes. */
  const place = (a: HTMLAnchorElement) => {
    pill.style.transition = "none";
    pill.style.clipPath = clipFor(a);
    void pill.offsetWidth;
    pill.style.transition = "";
  };

  const move = (a: HTMLAnchorElement | null) => {
    target = a;
    if (!a || nav.offsetParent === null) {
      pill.style.opacity = "0";
      shown = false;
      return;
    }
    if (shown) pill.style.clipPath = clipFor(a);
    else place(a);
    pill.style.opacity = "1";
    shown = true;
  };

  const current = () => links.find((a) => a.hasAttribute("aria-current")) ?? null;
  const linkOf = (el: EventTarget | null) =>
    el instanceof Element ? el.closest<HTMLAnchorElement>("nav a") : null;

  nav.addEventListener("pointerover", (e) => {
    const a = linkOf(e.target);
    if (a && a !== target) move(a);
  });
  nav.addEventListener("pointerleave", () => move(current()));
  nav.addEventListener("focusin", (e) => move(linkOf(e.target)));
  nav.addEventListener("focusout", (e) => {
    if (!nav.contains(e.relatedTarget as Node | null)) move(current());
  });

  // Widths change when the web font arrives and when the window resizes.
  const reflow = () => {
    if (shown && target) place(target);
  };
  new ResizeObserver(reflow).observe(nav);
  void document.fonts.ready.then(reflow);

  move(current());
  initScrollSpy(links, (a) => {
    for (const l of links) {
      if (l === a) l.setAttribute("aria-current", "location");
      else if (l.getAttribute("aria-current") === "location") l.removeAttribute("aria-current");
    }
    // Do not pull the pill away from a link the visitor is pointing at or has focused.
    if (!nav.matches(":hover") && !nav.contains(document.activeElement)) move(a);
  });
}

/** Home page only: links carry data-section; the section in view becomes the current link. */
function initScrollSpy(
  links: HTMLAnchorElement[],
  setCurrent: (a: HTMLAnchorElement | null) => void,
): void {
  const pairs = links.flatMap((a) => {
    const id = a.dataset.section;
    if (!id) return [];
    const el =
      document.querySelector<HTMLElement>(`[data-nav-section="${CSS.escape(id)}"]`) ??
      document.getElementById(id);
    return el ? [{ a, el }] : [];
  });
  if (pairs.length === 0) return;
  // Page order, not nav order: the nav lists Work before Live platform, the page does not.
  pairs.sort((x, y) =>
    x.el.compareDocumentPosition(y.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );

  const inView = new Set<Element>();
  let shown: HTMLAnchorElement | null | undefined;

  const update = () => {
    let hit: HTMLAnchorElement | null;
    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom) {
      // The last sections may never reach the spy line: at the bottom, the last one showing wins.
      hit =
        [...pairs].reverse().find((p) => p.el.getBoundingClientRect().top < window.innerHeight)
          ?.a ?? null;
    } else {
      // Several can touch the line at a boundary: the one furthest down the page wins.
      hit = [...pairs].reverse().find((p) => inView.has(p.el))?.a ?? null;
    }
    if (hit !== shown) setCurrent(hit);
    shown = hit;
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) inView.add(e.target);
        else inView.delete(e.target);
      }
      update();
    },
    { rootMargin: SPY_MARGIN },
  );
  for (const p of pairs) observer.observe(p.el);
  window.addEventListener("scroll", update, { passive: true });
}
