/**
 * Console shell: the ARIA tablist and the lazy loader. Kept tiny so it can ship with the page;
 * the data app (console.ts) is imported only when the console nears the viewport, or when a
 * proof link asks for one of its tabs.
 *
 * Tab switching is instant on purpose (high-frequency UI, no animation).
 */
export type TabKey = "cluster" | "delivery" | "traffic" | "data" | "terminal";

export interface ConsoleShell {
  root: HTMLElement;
  current(): TabKey;
  onChange(fn: (tab: TabKey) => void): void;
}

export function initConsoleShell(): void {
  const root = document.getElementById("inside");
  if (!root) return;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const listeners: ((tab: TabKey) => void)[] = [];
  let cur: TabKey = "cluster";

  const select = (btn: HTMLButtonElement, focus = false) => {
    for (const t of tabs) {
      const on = t === btn;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      const pane = document.getElementById(t.getAttribute("aria-controls") ?? "");
      if (pane) pane.hidden = !on;
    }
    cur = btn.id.slice(3) as TabKey;
    if (focus) btn.focus();
    listeners.forEach((fn) => fn(cur));
  };

  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(t));
    t.addEventListener("keydown", (e) => {
      const next = (
        {
          ArrowRight: (i + 1) % tabs.length,
          ArrowLeft: (i - 1 + tabs.length) % tabs.length,
          Home: 0,
          End: tabs.length - 1,
        } as Record<string, number>
      )[e.key];
      const target = next === undefined ? undefined : tabs[next];
      if (target) {
        e.preventDefault();
        select(target, true);
      }
    });
  });

  const shell: ConsoleShell = {
    root,
    current: () => cur,
    onChange: (fn) => listeners.push(fn),
  };

  let loading: Promise<void> | null = null;
  const load = () =>
    (loading ??= import("./console")
      .then(({ startConsole }) => startConsole(shell))
      .catch((err: unknown) => {
        loading = null;
        console.error("Console failed to load", err);
      }));

  // Proof links on service cards (and anywhere else) can open a console tab.
  document.addEventListener("click", (e) => {
    const a = (e.target as Element | null)?.closest<HTMLAnchorElement>("a[data-tab]");
    const btn = a && tabs.find((t) => t.id === `tb-${a.dataset.tab}`);
    if (btn) {
      select(btn);
      void load();
    }
  });

  new IntersectionObserver(
    (es, io) => {
      if (es.some((x) => x.isIntersecting)) {
        io.disconnect();
        void load();
      }
    },
    { rootMargin: "400px 0px" },
  ).observe(root);
}
