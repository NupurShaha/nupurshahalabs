import type { LiveOptions } from "../lib/live";

/** Reads the JSON block written by LiveConfig.astro. A JSON script tag never executes, so CSP allows it. */
export function readLiveConfig(): LiveOptions {
  const el = document.getElementById("live-config");
  if (!el?.textContent) throw new Error("live-config block missing");
  return JSON.parse(el.textContent) as LiveOptions;
}
