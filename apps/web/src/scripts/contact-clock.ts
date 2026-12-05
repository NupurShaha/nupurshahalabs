/**
 * The contact band's clock (components/ContactBand.astro): the time in the working time zone,
 * with rolling digits, and a note that says whether it is inside working hours. It is set once at
 * load and then ticks on each new minute, only while the band is on screen and the tab is shown.
 */
import { odo } from "./odo";
import { whileVisible } from "./while-visible";

export function initContactClock(): void {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const root of document.querySelectorAll<HTMLElement>("[data-clock]")) {
    const time = root.querySelector<HTMLElement>("[data-clock-time]");
    const note = root.querySelector<HTMLElement>("[data-clock-note]");
    if (!time || !note) continue;
    const d = root.dataset;
    const inLine = d.in ?? "";
    const out = d.out ?? "";
    const reply = d.reply ?? "";
    const start = Number(d.start);
    const end = Number(d.end);
    const format = new Intl.DateTimeFormat("en-GB", {
      timeZone: d.tz ?? "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });

    const tick = () => {
      const parts = format.formatToParts(new Date());
      const h = parts.find((p) => p.type === "hour")?.value ?? "00";
      const m = parts.find((p) => p.type === "minute")?.value ?? "00";
      odo(time, `${h}:${m}`, reduce);
      const hour = Number(h);
      const inside = hour >= start && hour < end;
      note.textContent = `${inside ? inLine : out} ${reply}`;
    };

    let timer = 0;
    const schedule = () => {
      // Wake just after the next minute starts, so the digits change on the minute.
      const now = Date.now();
      timer = window.setTimeout(
        () => {
          tick();
          schedule();
        },
        60_000 - (now % 60_000) + 50,
      );
    };
    tick();
    whileVisible(
      root,
      () => {
        tick();
        schedule();
      },
      () => window.clearTimeout(timer),
    );
  }
}
