import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import { site } from "../site.config";

const require = createRequire(import.meta.url);
const fontPath = (file: string) => require.resolve(`@fontsource/hanken-grotesk/files/${file}`);

let fonts:
  Promise<{ name: string; data: Buffer; weight: 400 | 700; style: "normal" }[]> | undefined;
function loadFonts() {
  fonts ??= Promise.all([
    readFile(fontPath("hanken-grotesk-latin-400-normal.woff")),
    readFile(fontPath("hanken-grotesk-latin-700-normal.woff")),
  ]).then(([regular, bold]) => [
    { name: "Hanken Grotesk", data: regular, weight: 400, style: "normal" },
    { name: "Hanken Grotesk", data: bold, weight: 700, style: "normal" },
  ]);
  return fonts;
}

type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({
  type,
  props: { style, children },
});

const cube = `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 26 26"><path d="M13 2l10 5.8v10.4L13 24 3 18.2V7.8z" fill="none" stroke="#111" stroke-width="1.6"/><path d="M13 2l10 5.8L13 13 3 7.8z" fill="#ffe600" stroke="#111" stroke-width="1.2"/><path d="M13 13v11" stroke="#111" stroke-width="1.2"/></svg>`;

const W = 1200;
const H = 630;
const PAD_X = 72;
const PAD_Y = 64;

/** The OG image template: white ground, drawing grid, cube mark, page title, domain. */
export async function renderOgImage(title: string, eyebrow: string): Promise<Buffer> {
  const tree = el(
    "div",
    {
      // Satori sizes boxes as content-box, so the padding is subtracted here.
      width: W - 2 * PAD_X,
      height: H - 2 * PAD_Y,
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: `${PAD_Y}px ${PAD_X}px`,
      backgroundColor: "#ffffff",
      backgroundImage:
        "linear-gradient(#f0f0ec 1px, transparent 1px), linear-gradient(90deg, #f0f0ec 1px, transparent 1px)",
      backgroundSize: "40px 40px",
      fontFamily: "Hanken Grotesk",
      color: "#111111",
    },
    [
      el(
        "div",
        { display: "flex", alignItems: "center", gap: "18px", fontSize: 34, fontWeight: 700 },
        [
          {
            type: "img",
            props: { src: `data:image/svg+xml,${encodeURIComponent(cube)}`, width: 56, height: 56 },
          },
          site.name,
        ],
      ),
      el("div", { display: "flex", flexDirection: "column", gap: "20px" }, [
        el("div", { fontSize: 28, color: "#55554f" }, eyebrow),
        el(
          "div",
          {
            fontSize: 72,
            fontWeight: 700,
            lineHeight: 1.04,
            letterSpacing: "-0.025em",
            maxWidth: "1000px",
          },
          title,
        ),
      ]),
      el(
        "div",
        { display: "flex", alignItems: "center", gap: "14px", fontSize: 26, color: "#55554f" },
        [
          el("div", {
            width: "18px",
            height: "18px",
            backgroundColor: "#ffe600",
            border: "1.5px solid #111",
          }),
          site.domain,
        ],
      ),
    ],
  );
  // satori accepts plain element objects; its type expects ReactNode.
  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], {
    width: W,
    height: H,
    fonts: await loadFonts(),
  });
  return new Resvg(svg, { fitTo: { mode: "width", value: W } }).render().asPng();
}
