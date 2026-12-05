/* Rolling digits, shared by the story's live numbers and the contact band's clock.
   Styles: .odo in styles/base.css. */

/**
 * Odometer digits (the mockup's M.odo): each digit is a column of 0 to 9 that slides to its
 * value, so a changing number rolls instead of flickering. The first value and reduced motion
 * land without rolling. Screen readers get the plain value from a visually hidden copy.
 */
export function odo(el: HTMLElement, value: string, reduce: boolean) {
  if (el.dataset.value === value) return;
  el.dataset.value = value;
  const shape = value.replace(/\d/g, "9");
  const fresh = el.dataset.shape !== shape;
  if (fresh) {
    el.dataset.shape = shape;
    el.classList.add("odo");
    const said = Object.assign(document.createElement("span"), { className: "visually-hidden" });
    const shown = [...value].map((ch) => {
      const span = document.createElement("span");
      span.setAttribute("aria-hidden", "true");
      if (!/\d/.test(ch)) {
        // A plain space would collapse inside the flex row.
        span.textContent = ch === " " ? "\u00a0" : ch;
        return span;
      }
      span.className = "col";
      for (let d = 0; d <= 9; d++) {
        span.append(Object.assign(document.createElement("span"), { textContent: String(d) }));
      }
      return span;
    });
    el.replaceChildren(said, ...shown);
  }
  const said = el.firstElementChild;
  if (said) said.textContent = value;
  [...value].forEach((ch, i) => {
    const col = el.children[i + 1] as HTMLElement | undefined;
    if (!col || !/\d/.test(ch)) return;
    const jump = fresh || reduce;
    if (jump) col.style.transition = "none";
    col.style.transform = `translateY(${-Number(ch) * 1.2}em)`;
    if (jump) {
      void col.offsetHeight;
      col.style.transition = "";
    }
  });
}
