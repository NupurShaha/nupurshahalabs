/**
 * Hold to confirm, for the one action a visitor can take that changes something (the console's
 * demo pod). While the button is held (mouse, touch, Space or Enter) a fill crosses it, linear,
 * over HOLD_MS; letting go early drains it in 200ms. The CSS for the fill is in Console.astro
 * (.hold, .press, .fired); keep its 2s in step with HOLD_MS.
 */
export const HOLD_MS = 2000;

interface HoldOptions {
  onConfirm: () => void;
  /** Let go before the fill was full. */
  onShort?: () => void;
}

export function holdToConfirm(btn: HTMLButtonElement, { onConfirm, onShort }: HoldOptions): void {
  let timer = 0;
  let holding = false;

  const begin = () => {
    if (btn.disabled || holding) return;
    holding = true;
    btn.classList.add("press");
    timer = window.setTimeout(() => {
      holding = false;
      btn.classList.remove("press");
      btn.classList.add("fired");
      onConfirm();
    }, HOLD_MS);
  };
  const cancel = () => {
    if (!holding) return;
    holding = false;
    window.clearTimeout(timer);
    btn.classList.remove("press");
    onShort?.();
  };
  const isKey = (e: KeyboardEvent) => e.key === " " || e.key === "Enter";

  btn.addEventListener("pointerdown", (e) => {
    if (e.button === 0 && e.isPrimary) begin();
  });
  btn.addEventListener("pointerup", cancel);
  btn.addEventListener("pointerleave", cancel);
  // A touch that turns into a scroll cancels the hold.
  btn.addEventListener("pointercancel", cancel);
  btn.addEventListener("blur", cancel);
  // A long press on a phone would otherwise open the context menu.
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  btn.addEventListener("keydown", (e) => {
    if (!isKey(e)) return;
    e.preventDefault();
    if (!e.repeat) begin();
  });
  btn.addEventListener("keyup", (e) => {
    if (!isKey(e)) return;
    e.preventDefault();
    cancel();
  });
}
