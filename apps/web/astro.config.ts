import sitemap from "@astrojs/sitemap";
import { defineConfig, fontProviders } from "astro/config";
import { site } from "./src/site.config";

/** Self-hosted, Latin-subset font files from the Fontsource packages. */
const variants = (pkg: string, weights: [string, ...string[]]) => {
  const [first, ...rest] = weights.map((weight) => ({
    weight,
    style: "normal" as const,
    src: [`./node_modules/@fontsource/${pkg}/files/${pkg}-latin-${weight}-normal.woff2`] as [
      string,
    ],
  }));
  if (!first) throw new Error("At least one font weight is required");
  return [first, ...rest] as [typeof first, ...(typeof first)[]];
};

export default defineConfig({
  site: `https://${site.domain}`,
  trailingSlash: "never",
  build: { format: "file" },
  integrations: [sitemap()],
  // Never inline scripts into the HTML: the CSP allows only script-src 'self'.
  vite: { build: { assetsInlineLimit: 0 } },
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Hanken Grotesk",
      cssVariable: "--font-sans",
      display: "swap",
      fallbacks: ["system-ui", "sans-serif"],
      options: { variants: variants("hanken-grotesk", ["400", "500", "600", "700"]) },
    },
    {
      provider: fontProviders.local(),
      name: "JetBrains Mono",
      cssVariable: "--font-mono",
      display: "swap",
      fallbacks: ["ui-monospace", "monospace"],
      options: { variants: variants("jetbrains-mono", ["400", "500"]) },
    },
  ],
});
