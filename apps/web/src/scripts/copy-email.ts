/**
 * Copy-email buttons (components/CopyEmail.astro). The markup is a mailto link; when the
 * clipboard is available it becomes a button that copies the address and confirms for two
 * seconds. If copying fails, the mail app opens as it would without JavaScript.
 */

const CONFIRM_MS = 2000;

export function initCopyEmail(): void {
  if (!navigator.clipboard) return;
  for (const el of document.querySelectorAll<HTMLAnchorElement>("[data-copy-email]")) {
    if (el.dataset.copyReady) continue;
    el.dataset.copyReady = "true";
    enhance(el);
  }
}

function enhance(el: HTMLAnchorElement): void {
  const email = el.dataset.copyEmail ?? "";
  const text = el.querySelector<HTMLElement>("[data-copy-text]");
  if (!email || !text) return;

  el.setAttribute("role", "button");
  el.setAttribute("aria-label", el.dataset.copyLabel ?? email);

  // Announced once per copy, outside the button so its own label stays stable.
  const status = document.createElement("span");
  status.className = "visually-hidden";
  status.setAttribute("aria-live", "polite");
  el.after(status);

  let timer = 0;
  const confirm = () => {
    window.clearTimeout(timer);
    el.classList.add("done");
    text.textContent = el.dataset.copied ?? "";
    status.textContent = el.dataset.copiedAnnounce ?? "";
    timer = window.setTimeout(() => {
      el.classList.remove("done");
      text.textContent = email;
      status.textContent = "";
    }, CONFIRM_MS);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      confirm();
    } catch {
      window.location.href = el.href;
    }
  };

  el.addEventListener("click", (e) => {
    e.preventDefault();
    void copy();
  });
  // A link only answers Enter; a button also answers Space.
  el.addEventListener("keydown", (e) => {
    if (e.key === " ") {
      e.preventDefault();
      void copy();
    }
  });
}
