/**
 * Runs a loop only while an element is on screen and the tab is shown (the mockup's
 * M.whileVisible). `start` and `stop` are called on each change, never twice in a row.
 */
export function whileVisible(
  el: Element,
  start: () => void,
  stop: () => void,
  margin = "0px",
): void {
  let on = false;
  let seen = false;
  const sync = () => {
    const want = seen && !document.hidden;
    if (want === on) return;
    on = want;
    if (on) start();
    else stop();
  };
  new IntersectionObserver(
    (entries) => {
      for (const e of entries) seen = e.isIntersecting;
      sync();
    },
    { rootMargin: margin },
  ).observe(el);
  document.addEventListener("visibilitychange", sync);
}
