/**
 * Builds the isometric construction drawing for the scroll story, at build time.
 * Kept in step with the v2 mockup's M.scene(): every part has an id (see LAYERS and FOCUS in
 * src/scripts/stage.ts). The markup is the FINISHED drawing (step 7) inside a camera group
 * (#cam), so visitors without JavaScript see it complete; src/scripts/stage.ts then builds it.
 *
 * Projection: P(x,y,z) = [500 + (x-y)*0.866, 200 + (x+y)*0.5 - z]
 */

export interface StageLabels {
  vcn: string;
  subnet: string;
  machine: string;
  stations: [string, string, string, string];
  argo: string;
  edge: string;
  tunnel: string;
  ports: string;
  prometheus: string;
  chart: string;
  alert: string;
  replaced: string;
  bill: string;
  amount: string;
  aws: string;
}

type V3 = [number, number, number];

const P = (x: number, y: number, z: number): [number, number] => [
  500 + (x - y) * 0.8660254,
  200 + (x + y) * 0.5 - z,
];
const f = (n: number) => n.toFixed(1);
const pt = (x: number, y: number, z: number) => P(x, y, z).map(f).join(",");
const q = (a: V3[]) => a.map((v) => pt(...v)).join(" ");
const pg = (a: V3[], c: string) => `<polygon points="${q(a)}" class="${c}"/>`;
const box = (x: number, y: number, z: number, w: number, d: number, h: number, top = "t") =>
  pg(
    [
      [x, y, z + h],
      [x + w, y, z + h],
      [x + w, y + d, z + h],
      [x, y + d, z + h],
    ],
    top,
  ) +
  pg(
    [
      [x, y + d, z + h],
      [x + w, y + d, z + h],
      [x + w, y + d, z],
      [x, y + d, z],
    ],
    "l",
  ) +
  pg(
    [
      [x + w, y, z + h],
      [x + w, y + d, z + h],
      [x + w, y + d, z],
      [x + w, y, z],
    ],
    "r",
  );
const rect = (a: number, b: number, c: number, d: number, z: number, cls: string, id: string) =>
  `<path id="${id}" class="${cls}" d="M${pt(a, b, z)}L${pt(c, b, z)}L${pt(c, d, z)}L${pt(a, d, z)}Z"/>`;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A label. data-ch is the chapter that introduces it. */
const lab = (x: number, y: number, txt: string, ch: number, anchor = "start", id = "") =>
  `<text${id ? ` id="${id}"` : ""} class="lb" data-ch="${ch}" x="${f(x)}" y="${f(y)}" text-anchor="${anchor}">${esc(txt)}</text>`;
/** A label that only shows during a step's short story (no data-ch: no layer owns it). */
const note = (x: number, y: number, txt: string, id: string) =>
  `<text id="${id}" class="lb" x="${f(x)}" y="${f(y)}" text-anchor="end" style="opacity:0">${esc(txt)}</text>`;

/** Namespaces: origin x, y and name. */
const NS: [number, number, string][] = [
  [20, 20, "web"],
  [190, 20, "gitops"],
  [20, 190, "observe"],
  [190, 190, "system"],
];
const OFF: [number, number][] = [
  [22, 22],
  [86, 22],
  [22, 86],
  [86, 86],
];
const PODS: [string, number, number][] = [
  ["w1", 0, 0],
  ["w2", 0, 1],
  ["w3", 0, 2],
  ["w4", 0, 3],
  ["g1", 1, 0],
  ["g2", 1, 1],
  ["o1", 2, 0],
  ["o2", 2, 1],
  ["o3", 2, 2],
  ["s1", 3, 0],
  ["s2", 3, 1],
  ["s3", 3, 2],
];

const POD_POS = PODS.map(([id, n, o]) => {
  const ns = NS[n] as [number, number, string];
  const off = OFF[o] as [number, number];
  return { id, ns: n, x: ns[0] + off[0], y: ns[1] + off[1] };
});
/** The top centre of a pod, in drawing units. */
const top = (id: string) => {
  const p = POD_POS.find((o) => o.id === id);
  if (!p) throw new Error(`Unknown pod ${id}`);
  return P(p.x + 17, p.y + 17, 70);
};
/** The top centre of a namespace slab. */
const nsTop = (n: number) => {
  const ns = NS[n] as [number, number, string];
  return P(ns[0] + 75, ns[1] + 75, 36);
};

/**
 * Named points of the drawing that annotations point at (chapters.yaml `notes[].anchor`),
 * in drawing units. Kept here so content never holds pixel values.
 */
export const ANCHORS: Record<string, [number, number]> = {
  network: P(-60, 280, 0),
  machine: P(360, 250, 12),
  "machine-front": P(0, 300, 12),
  "machine-right": P(360, 0, 12),
  "ns-web": nsTop(0),
  "ns-gitops": nsTop(1),
  "ns-observe": nsTop(2),
  pipeline: P(200, -160, 18),
  argo: top("g1"),
  "web-pod": top("w2"),
  tunnel: [176, 140],
  "edge-path": [300, 340],
  "system-pod": top("s1"),
  prometheus: top("o1"),
  chart: [175, 640],
  "oom-pod": top("w3"),
  cost: [835, 612],
};

export function buildScene(L: StageLabels): string {
  const pods = POD_POS;
  // Paint back to front.
  const order = [...pods].sort((a, b) => a.x + a.y - (b.x + b.y));

  let grid = "";
  for (let i = -120; i <= 480; i += 40) {
    grid += `M${pt(i, -120, 0)}L${pt(i, 480, 0)}M${pt(-120, i, 0)}L${pt(480, i, 0)}`;
  }
  let h = `<path id="gr" class="gr" d="${grid}"/>`;
  h += rect(-60, -60, 420, 420, 0, "ln", "vcn") + rect(-25, -25, 385, 385, 0, "thin", "sub");

  // Pencil ghost of the node, namespaces and pods: shown until the pods are built, so it starts
  // hidden (.off) in the finished drawing.
  let gh = box(0, 0, 0, 360, 360, 24);
  NS.forEach((n) => (gh += box(n[0], n[1], 24, 150, 150, 12)));
  gh += order.map((p) => box(p.x, p.y, 36, 34, 34, 34)).join("");
  h += `<g id="ghost" class="gh off">${gh}</g>`;
  h += `<g id="node">${box(0, 0, 0, 360, 360, 24)}</g>`;
  NS.forEach((n, i) => (h += `<g class="ns" id="ns${i}">${box(n[0], n[1], 24, 150, 150, 12)}</g>`));
  order.forEach((p) => {
    // In the finished drawing the old web pod (w2) has been rolled to the new yellow one.
    h += `<g class="pod ns${p.ns}p" id="${p.id}"${p.id === "w2" ? ' style="opacity:0"' : ""}>${box(p.x, p.y, 36, 34, 34, 34)}</g>`;
    if (p.id === "w2") h += `<g id="wnew">${box(p.x, p.y, 36, 34, 34, 34, "ty")}</g>`;
  });

  L.stations.forEach((s, i) => {
    const x = 60 + i * 90;
    h += `<g class="stn" id="st${i}">${box(x, -160, 0, 44, 44, 18)}</g>`;
    const c = P(x + 22, -160, 18);
    h += lab(c[0], c[1] - 14, s, 3, "middle", `stl${i}`);
  });
  const s0 = P(82, -138, 18);
  const s3 = P(352, -138, 18);
  const g1 = top("g1");
  const w2 = top("w2");
  h += `<path id="pipe" class="ln" d="M${s0.map(f)}L${s3.map(f)}C${f(s3[0])},${f(s3[1] + 60)} ${f(g1[0] + 70)},${f(g1[1] - 10)} ${g1.map(f)}L${w2.map(f)}"/>`;

  const sCf = top("s2");
  const sTr = top("s1");
  const w1 = top("w1");
  const o1 = top("o1");
  h += `<path id="tun" class="ln" style="stroke-dasharray:5 6" d="M190,178C250,330 420,430 ${sCf.map(f)}L${sTr.map(f)}L${w1.map(f)}"/>`;
  h += `<g id="cloud"><path class="t" style="stroke-width:1.3" d="M96 150c0-22 18-36 40-34 8-20 28-30 50-25 18 4 31 19 33 37 19 1 32 14 32 30 0 15-13 26-29 26H126c-17 0-30-15-30-34z"/><path class="ln" d="M155 120l14 6v12c0 10-6 17-14 21-8-4-14-11-14-21v-12z"/></g>`;
  h +=
    lab(170, 232, L.edge, 4, "middle") +
    lab(214, 266, L.tunnel, 4) +
    lab(500, 690, L.ports, 4, "middle");
  h += `<g id="scr">${pods
    .filter((p) => p.id !== "o1")
    .map((p) => `<path class="thin" d="M${top(p.id).map(f)}L${o1.map(f)}"/>`)
    .join("")}</g>`;
  h += `<g id="chart"><rect x="40" y="560" width="270" height="150" rx="10" class="t"/><text x="58" y="590">${esc(L.chart)}</text><path id="spark" class="ln" style="stroke-width:2" d="M58 680L84 664L110 670L136 648L162 656L188 636L214 644L240 622L266 632L292 612"/><text id="sparkv" x="292" y="590" text-anchor="end"></text></g>`;
  h += `<g id="tag"><path class="thin" d="M905 590L812 392"/><rect x="690" y="590" width="290" height="114" rx="10" class="t"/><text x="718" y="622">${esc(L.bill)}</text><text x="718" y="664" class="big">${esc(L.amount)}</text><text x="718" y="690" class="small">${esc(L.aws)}</text></g>`;
  h +=
    lab(92, 410, L.vcn, 1, "start", "lvcn") +
    lab(930, 470, L.subnet, 1, "end", "lsub") +
    lab(660, 575, L.machine, 1, "start", "lmach");
  const nl: [number, number, string][] = [
    [430, 170, "end"],
    [792, 335, "start"],
    [208, 335, "end"],
    [515, 522, "start"],
  ];
  nl.forEach((n, i) => (h += lab(n[0], n[1], NS[i]?.[2] ?? "", 2, n[2], `nl${i}`)));
  h +=
    lab(g1[0] + 30, g1[1] - 26, L.argo, 3, "start", "largo") +
    lab(o1[0] - 24, o1[1] + 40, L.prometheus, 5, "end", "lprom");
  const w3 = top("w3");
  h += note(w3[0] - 40, w3[1] - 30, L.alert, "al1");
  h += note(w3[0] - 40, w3[1] - 30, L.replaced, "al2");
  h += `<g id="bad" style="opacity:0"><circle r="7" fill="var(--ink)"/><path d="M-3-3L3 3M3-3L-3 3" stroke="var(--bg)" stroke-width="1.5"/></g>`;
  h += `<circle id="pk1" r="5" class="ty" style="opacity:0"/><circle id="pk2" r="5" class="ty" style="opacity:0"/>`;
  h += `<rect id="tok" x="-8" y="-8" width="16" height="16" class="ty" style="stroke-width:1.4;opacity:0"/>`;
  return `<g id="cam">${h}</g>`;
}
