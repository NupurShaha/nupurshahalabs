/**
 * The nine animated service-card drawings, built at build time (ported from the prototype).
 * Words inside a drawing come from the service's `drawingLabels` in src/content/services/.
 * The keyframes the drawings use are generated here too, so nothing is injected at runtime.
 *
 * Keyframe families, n = start percent of the loop:
 *   in{n}  fade up and settle      dr{n}  drop in from above
 *   ln{n}  a code line grows        fl{n}  flash on, then off
 */
import type { drawingKeys } from "../content.config";

export type DrawingKey = (typeof drawingKeys)[number];
type Labels = Record<string, string>;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** CSS class suffix and loop length per drawing. */
export const drawingMeta: Record<DrawingKey, { cls: string; seconds: number }> = {
  migration: { cls: "mig", seconds: 5.6 },
  iac: { cls: "iac", seconds: 6.5 },
  kubernetes: { cls: "k8s", seconds: 7 },
  cicd: { cls: "cicd", seconds: 6 },
  platform: { cls: "plat", seconds: 7 },
  observability: { cls: "obs", seconds: 6.5 },
  oncall: { cls: "call", seconds: 8 },
  security: { cls: "sec", seconds: 5 },
  cost: { cls: "cost", seconds: 6.5 },
};

/** Label keys each drawing needs. The build fails if a service file is missing one. */
export const drawingLabelKeys: Record<DrawingKey, string[]> = {
  migration: ["oldHost", "zone", "web", "workers", "database"],
  iac: ["file", "vpc", "cluster", "database", "plan"],
  kubernetes: ["node", "oom", "replaced", "scaled"],
  cicd: [
    "push",
    "build",
    "buildSub",
    "scan",
    "scanSub",
    "sign",
    "signSub",
    "deploy",
    "deploySub",
    "done",
  ],
  platform: [
    "title",
    "nameLabel",
    "name",
    "templateLabel",
    "template",
    "envLabel",
    "env",
    "button",
    "done",
  ],
  observability: ["target", "alert", "ok"],
  oncall: ["zone", "zoneSub", "paged", "ack", "mitigated", "writeup"],
  security: ["left", "right", "caption", "blocked"],
  cost: ["before", "after", "done"],
};

export interface Drawing {
  svg: string;
  cls: string;
}

export function buildDrawing(key: DrawingKey, labels: Labels, used: Set<string>): Drawing {
  for (const k of drawingLabelKeys[key]) {
    if (!labels[k]) throw new Error(`Drawing "${key}" needs drawingLabels.${k}`);
  }
  const L = (k: string) => esc(labels[k] ?? "");
  /** Animated element: a keyframe family name, extra classes, extra inline style. */
  const A = (n: string, c = "", st = "") => {
    used.add(n);
    return `class="a ${c}" style="animation-name:${n};${st}"`;
  };
  const V = (s: string) =>
    `<svg viewBox="0 0 360 240" preserveAspectRatio="xMidYMid meet">${s}</svg>`;

  switch (key) {
    case "migration":
      return {
        cls: drawingMeta[key].cls,
        svg: V(`<rect x="22" y="58" width="112" height="132" rx="8" class="f1"/><path d="M22 80h112" class="o"/><circle cx="34" cy="69" r="3" class="fk"/><circle cx="44" cy="69" r="3" class="o"/>
<text x="78" y="214" text-anchor="middle">${L("oldHost")}</text>
<rect x="214" y="40" width="126" height="166" rx="12" class="dash"/><rect x="224" y="54" width="106" height="68" rx="6" class="dash2"/><rect x="224" y="130" width="106" height="66" rx="6" class="dash2"/>
<text x="277" y="228" text-anchor="middle">${L("zone")}</text>
<path d="M148 124h50M192 118l6 6-6 6" class="o"/>
<g class="a mv" style="--dx:199px;--dy:-26px"><rect x="44" y="90" width="68" height="20" rx="4" class="f2"/><text x="78" y="104" text-anchor="middle" class="s">${L("web")}</text></g>
<g class="a mv" style="--dx:199px;--dy:-26px;animation-delay:.22s"><rect x="44" y="118" width="68" height="20" rx="4" class="f2"/><text x="78" y="132" text-anchor="middle" class="s">${L("workers")}</text></g>
<g class="a mv" style="--dx:199px;--dy:4px;animation-delay:.5s"><rect x="44" y="146" width="68" height="20" rx="4" class="f3"/><text x="78" y="160" text-anchor="middle" class="s">${L("database")}</text></g>
<g ${A("in58")}><circle cx="336" cy="44" r="12" class="fy"/><path d="M330.5 44l3.5 3.5 6.5-7" class="o"/></g>`),
      };
    case "iac": {
      const lines: [number, number, number, number, boolean][] = [
        [34, 70, 96, 4, false],
        [46, 86, 112, 8, false],
        [46, 102, 74, 12, true],
        [46, 118, 90, 16, false],
        [34, 134, 30, 20, false],
        [34, 154, 104, 26, false],
        [46, 170, 82, 30, false],
        [46, 186, 60, 34, false],
      ];
      return {
        cls: drawingMeta[key].cls,
        svg: V(`<rect x="20" y="30" width="152" height="182" rx="10" class="code"/><text x="34" y="54" class="tw">${L("file")}</text>
${lines.map(([x, y, w, n, yy]) => `<rect x="${x}" y="${y}" width="${w}" height="6" rx="3" ${A(`ln${n}`, "lnx")} fill="${yy ? "#ffe600" : "#e9e9e3"}"/>`).join("")}
<g ${A("in40")}><rect x="194" y="30" width="146" height="182" rx="12" class="dash"/><text x="206" y="50">${L("vpc")}</text></g>
<g ${A("in46")}><rect x="208" y="64" width="118" height="52" rx="8" class="f2"/><text x="220" y="95">${L("cluster")}</text></g>
<g ${A("in52")}><rect x="208" y="128" width="118" height="52" rx="8" class="f3"/><text x="220" y="159">${L("database")}</text></g>
<g ${A("in60")}><rect x="232" y="196" width="100" height="26" rx="13" class="fy"/><text x="282" y="213.5" text-anchor="middle">${L("plan")}</text></g>`),
      };
    }
    case "kubernetes":
      return {
        cls: drawingMeta[key].cls,
        svg: V(`<rect x="20" y="36" width="320" height="168" rx="12" class="f1"/><text x="36" y="62">${L("node")}</text>
${[40, 116, 192, 268].map((x) => `<rect x="${x}" y="86" width="52" height="52" rx="10" class="dash2"/>`).join("")}
<rect x="40" y="86" width="52" height="52" rx="10" class="f2"/>
<rect x="116" y="86" width="52" height="52" rx="10" class="a crash f2 h"/>
<rect x="116" y="86" width="52" height="52" rx="10" ${A("dr40", "fy")}/>
<rect x="192" y="86" width="52" height="52" rx="10" ${A("in60", "f2")}/>
<rect x="268" y="86" width="52" height="52" rx="10" ${A("in66", "f2")}/>
<text x="142" y="164" text-anchor="middle" ${A("fl20", "h")}>${L("oom")}</text>
<text x="142" y="164" text-anchor="middle" ${A("in44")}>${L("replaced")}</text>
<g ${A("in70")}><rect x="214" y="166" width="112" height="26" rx="13" class="fy"/><text x="270" y="183.5" text-anchor="middle">${L("scaled")}</text></g>`),
      };
    case "cicd": {
      const st: [number, string, string, number][] = [
        [50, L("build"), L("buildSub"), 16],
        [130, L("scan"), L("scanSub"), 34],
        [210, L("sign"), L("signSub"), 54],
        [290, L("deploy"), L("deploySub"), 72],
      ];
      return {
        cls: drawingMeta[key].cls,
        svg: V(`<rect x="22" y="34" width="116" height="28" rx="14" class="f1"/><text x="80" y="52.5" text-anchor="middle">${L("push")}</text>
<path d="M50 120H290" class="o"/>
<g class="a tok"><rect x="42" y="112" width="16" height="16" class="fy" transform="rotate(45 50 120)"/></g>
${st.map(([x, a, b, n]) => `<circle cx="${x}" cy="120" r="20" class="f1"/><g ${A(`in${n}`)}><circle cx="${x}" cy="120" r="20" class="fk"/><path d="M${x - 8} 120l5 5 10-10" class="ck"/></g><text x="${x}" y="164" text-anchor="middle">${a}</text><text x="${x}" y="182" text-anchor="middle" class="tm s">${b}</text>`).join("")}
<g ${A("in76")}><rect x="206" y="34" width="134" height="28" rx="14" class="fy"/><text x="273" y="52.5" text-anchor="middle">${L("done")}</text></g>`),
      };
    }
    case "platform":
      return {
        cls: drawingMeta[key].cls,
        svg: V(`<rect x="24" y="24" width="312" height="192" rx="12" class="f1"/><path d="M24 52h312" class="o"/><circle cx="40" cy="38" r="4" class="f2"/><circle cx="52" cy="38" r="4" class="f2"/><text x="70" y="43">${L("title")}</text>
<text x="44" y="86" class="tm">${L("nameLabel")}</text><text x="134" y="86">${L("name")}</text>
<text x="44" y="112" class="tm">${L("templateLabel")}</text><text x="134" y="112">${L("template")}</text>
<text x="44" y="138" class="tm">${L("envLabel")}</text><text x="134" y="138">${L("env")}</text>
<g class="a press"><rect x="44" y="160" width="100" height="36" rx="8" class="fk"/><text x="94" y="183" text-anchor="middle" class="tw">${L("button")}</text></g>
<rect x="164" y="173" width="150" height="10" rx="5" class="f2"/><rect x="164" y="173" width="150" height="10" rx="5" class="a bar fy"/>
<g ${A("in72")}><rect x="214" y="66" width="108" height="26" rx="13" class="fy"/><text x="268" y="83.5" text-anchor="middle">${L("done")}</text></g>
<g class="a cur h"><path d="M0 0v20l5.5-4.5 4 8.5 3.4-1.6-4-8.3H16z" class="f1"/></g>`),
      };
    case "observability":
      return {
        cls: drawingMeta[key].cls,
        svg: V(`<path d="M40 28V200H336" class="o"/>
<path d="M40 92H336" class="thr"/><text x="334" y="84" text-anchor="end" class="tm">${L("target")}</text>
<path class="a draw" pathLength="1" d="M40 178L64 172L88 176L112 166L136 170L160 160L184 168L200 152L214 60L228 154L252 164L276 158L300 166L336 160"/>
<g ${A("in36")}><circle cx="214" cy="60" r="6" class="fy"/></g>
<g class="a ring"><path d="M290 26a10 10 0 0 0-10 10v8l-4 6h28l-4-6v-8a10 10 0 0 0-10-10zM286 54a4 4 0 0 0 8 0" class="f1"/></g>
<g ${A("fl46", "h")}><rect x="52" y="32" width="150" height="26" rx="13" class="fy"/><text x="127" y="49.5" text-anchor="middle">${L("alert")}</text></g>
<g ${A("in70")}><rect x="52" y="32" width="150" height="26" rx="13" class="f1"/><text x="127" y="49.5" text-anchor="middle">${L("ok")}</text></g>`),
      };
    case "oncall": {
      const f = (v: number) => v.toFixed(1);
      const ticks = Array.from({ length: 24 }, (_, k) => {
        const a = (k * Math.PI) / 12;
        const r1 = k % 6 ? 78 : 70;
        const r2 = 84;
        return `<path d="M${f(110 + r1 * Math.sin(a))} ${f(122 - r1 * Math.cos(a))}L${f(110 + r2 * Math.sin(a))} ${f(122 - r2 * Math.cos(a))}" class="o"/>`;
      }).join("");
      const steps: [string, number, number, string][] = [
        [L("paged"), 8, 44, "f1"],
        [L("ack"), 26, 88, "f1"],
        [L("mitigated"), 46, 132, "f1"],
        [L("writeup"), 64, 176, "fy"],
      ];
      return {
        cls: drawingMeta[key].cls,
        svg: V(`<circle cx="110" cy="122" r="84" class="o"/>${ticks}
<text x="110" y="122" text-anchor="middle" class="big">${L("zone")}</text><text x="110" y="142" text-anchor="middle" class="tm">${L("zoneSub")}</text>
<g class="a spin"><circle cx="110" cy="38" r="7" class="fy"/></g>
${steps.map(([tx, n, y, c]) => `<g ${A(`in${n}`)}><rect x="216" y="${y}" width="128" height="30" rx="15" class="${c}"/><circle cx="232" cy="${y + 15}" r="3.5" class="fk"/><text x="244" y="${y + 19.5}">${tx}</text></g>`).join("")}`),
      };
    }
    case "security":
      return {
        cls: drawingMeta[key].cls,
        svg: V(`<text x="22" y="44" class="tm">${L("left")}</text><text x="338" y="44" text-anchor="end" class="tm">${L("right")}</text>
<path d="M20 120H340" class="dash2"/>
<g class="a pg"><rect x="14" y="112" width="16" height="16" rx="3" class="f2"/></g>
<g class="a pg" style="animation-delay:2.3s"><rect x="14" y="112" width="16" height="16" rx="3" class="f2"/></g>
<path class="a shield f1" d="M180 62l42 15v35c0 29-19 50-42 60-23-10-42-31-42-60V77z"/>
<path d="M166 117l10 10 20-20" class="o" style="stroke-width:2"/>
<g class="a pb" style="animation-delay:1.2s"><rect x="14" y="112" width="16" height="16" rx="3" class="fk"/><path d="M18 116l8 8M26 116l-8 8" class="ck" style="stroke-width:1.6"/></g>
<text x="180" y="204" text-anchor="middle">${L("caption")}</text>
<g ${A("fl64", "h")}><rect x="34" y="146" width="92" height="26" rx="13" class="fy"/><text x="80" y="163.5" text-anchor="middle">${L("blocked")}</text></g>`),
      };
    case "cost": {
      const bars: [number, number][] = [
        [150, 0.46],
        [128, 0.52],
        [160, 0.4],
        [118, 0.58],
        [142, 0.5],
        [136, 0.44],
      ];
      const delays = [0, 0.05, 0.12, 0.16, 0.22, 0.25];
      return {
        cls: drawingMeta[key].cls,
        svg: V(`<path d="M30 200H332" class="o"/>
${bars
  .map(([ht, s], i) => {
    const x = 44 + i * 48;
    return `<rect x="${x}" y="${200 - ht}" width="28" height="${ht}" rx="3" class="dash2"/><rect x="${x}" y="${200 - ht}" width="28" height="${ht}" rx="3" class="a sh f2" style="--s:${s};animation-delay:${delays[i]}s"/>`;
  })
  .join("")}
<rect x="30" y="215" width="12" height="12" rx="2" class="dash2"/><text x="48" y="226" class="tm">${L("before")}</text><rect x="112" y="215" width="12" height="12" rx="2" class="f2"/><text x="130" y="226" class="tm">${L("after")}</text>
<g ${A("in60")}><rect x="176" y="16" width="160" height="26" rx="13" class="fy"/><text x="256" y="33.5" text-anchor="middle">${L("done")}</text></g>`),
      };
    }
  }
}

/** Keyframes for the families the drawings used (generated once, at build time). */
export function drawingKeyframes(used: Set<string>): string {
  const out: string[] = [];
  for (const name of [...used].sort()) {
    const m = /^(in|dr|ln|fl)(\d+)$/.exec(name);
    if (!m) throw new Error(`Unknown keyframe family ${name}`);
    const n = Number(m[2]);
    const body = {
      in: `0%,${n}%{opacity:0;transform:translateY(6px) scale(.97)}${n + 6}%,92%{opacity:1;transform:none}97%,100%{opacity:0;transform:none}`,
      dr: `0%,${n}%{opacity:0;transform:translateY(-14px)}${n + 6}%,92%{opacity:1;transform:none}97%,100%{opacity:0;transform:none}`,
      ln: `0%,${n}%{opacity:0;transform:scaleX(.03)}${n + 1}%{opacity:1}${n + 8}%,92%{opacity:1;transform:none}97%,100%{opacity:0;transform:none}`,
      fl: `0%,${n}%{opacity:0}${n + 4}%,${n + 16}%{opacity:1}${n + 20}%,100%{opacity:0}`,
    }[m[1] as "in" | "dr" | "ln" | "fl"];
    out.push(`@keyframes ${name}{${body}}`);
  }
  return out.join("\n");
}
