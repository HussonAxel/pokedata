/**
 * Petites illustrations originales du potager. Dessin en coordonnées locales, puis
 * rendu à haute définition pour les gros plans et les écrans denses.
 * Depuis la racine : node apps/web/scripts/garden-art.mjs
 */
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const folder = fileURLToPath(new URL("../public/foyer/garden/", import.meta.url));
await mkdir(folder, { recursive: true });

const colors = {
  bark: ["#ffe29b", "#d5995e", "#8e5037"],
  earth: ["#b0774a", "#925238", "#693c30"],
  leaf: ["#d9ef67", "#70b541", "#297344"],
  mint: ["#96ef9c", "#42b57f", "#1a7861"],
  berry: ["#ffddd0", "#ff6559", "#bd2547"],
  sun: ["#fff798", "#ffc546", "#ef7725"],
  squash: ["#ffed86", "#ffa632", "#db6020"],
  flax: ["#e6f4ff", "#83b0fc", "#5462d6"],
  star: ["#ffdcf8", "#db82f0", "#8b42bc"],
  tank: ["#effad4", "#8cd9cc", "#3690a1"],
  metal: ["#909aa1", "#526077", "#343352"],
  water: ["#afffff", "#50cbf6", "#3685d4"],
  cloud: ["#ffffff", "#e7f2fc", "#97bada"],
  storm: ["#cedbe8", "#8298bd", "#505686"],
};
const defs = Object.entries(colors)
  .map(
    ([name, [light, mid, dark]]) => `<linearGradient id="${name}" x2="0.22" y2="1">
    <stop stop-color="${light}"/><stop offset=".45" stop-color="${mid}"/>
    <stop offset="1" stop-color="${dark}"/></linearGradient>`,
  )
  .join("");
const paint = (color) => (colors[color] ? `url(#${color})` : color);
const line = (stroke, width) => `stroke="${stroke}" stroke-width="${width}"`;
const path = (d, fill = "none", stroke = "#624134", width = 1.6) =>
  `<path d="${d}" fill="${paint(fill)}" ${line(stroke, width)}/>`;
const oval = (x, y, w, h, fill, stroke = "none", width = 1.6) =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${paint(fill)}" ${line(stroke, width)}/>`;
const rect = (x, y, w, h, r, fill, stroke = "none", width = 1.6) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${paint(fill)}" ${line(stroke, width)}/>`;
const at = (x, y, body, scale = 1, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${body}</g>`;
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
async function save(name, w, h, body, size = 160) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" stroke-linejoin="round" stroke-linecap="round"><defs>${defs}</defs>${body}</svg>`;
  await sharp(Buffer.from(svg), { density: 288 })
    .resize({ width: size })
    .webp({ quality: 94, alphaQuality: 100 })
    .toFile(folder + name + ".webp");
}

function leaves(tone) {
  return (
    path("M0 1 Q-21 1 -21 -16 Q-4 -19 0 -3 Q3 -20 20 -17 Q22 -1 0 1Z", tone, "#295538") +
    path("M-14 -12 L0 -1 L13 -12", "none", "#efffa4", 1.3)
  );
}
const stem = path("M0 0 Q-3 -14 2 -29", "none", "#305933", 3);
const flower = (color, n) =>
  repeat(n, (i) =>
    at(
      0,
      0,
      path(
        "M0 0 C-12 -8 -9 -19 0 -18 C10 -18 11 -7 0 0",
        color,
        color === "flax" ? "#4c528f" : "#894080",
        1.3,
      ),
      1,
      (360 * i) / n,
    ),
  ) +
  oval(0, 0, 6, 6, "sun", "#956331") +
  oval(-1, -2, 2, 1.3, "white");
const fruit =
  oval(0, 0, 9.5, 10, "berry", "#8c333a") +
  path("M-6 -8 L-2 -9 L0 -13 L2 -9 L6 -9 L3 -6 L5 -3 L0 -5 L-4 -3 L-3 -6Z", "leaf", "#35612d", 1) +
  oval(-4, -2, 2, 2.6, "#fff9e0");
const squash =
  path("M0 -7 Q-5 -14 2 -20 L6 -19 L4 -9", "leaf", "#3c6132", 2) +
  oval(-7, 1, 10, 12, "squash", "#934226") +
  oval(7, 1, 10, 12, "squash", "#934226") +
  oval(0, 2, 9, 13, "squash", "#ac4e25", 1.2) +
  path("M-4 -2Q-4 -6 -1 -7", "none", "#fff3b0", 2.5);
const star =
  path(
    "M0 -20 L6 -9 L18 -6 L10 3 L12 16 L0 11 L-12 16 L-10 3 L-18 -6 L-6 -9Z",
    "star",
    "#6d4681",
    2,
  ) +
  path("M-9 -5 L-3 -6 L0 -13", "none", "#fff1fe", 2.5) +
  oval(0, 0, 5, 5, "sun", "#8b5482", 1);
const buds = {
  berry: at(-9, -27, fruit, 0.96, -20) + at(9, -24, fruit, 0.94, 24) + at(-2, -12, fruit, 1.1),
  squash: at(0, -11, squash, 1.18, -8),
  flax: at(10, -21, flower("flax", 5), 0.67) + at(-6, -30, flower("flax", 5), 0.96, 12),
  star: at(0, -28, star, 1.12, -6) + at(12, -10, star, 0.5, 20),
};

function plant(kind, stage) {
  const green = kind === "flax" || kind === "star" ? "mint" : "leaf";
  if (stage === 0) return at(0, -2, leaves("leaf"), 0.66);
  const canopy =
    stem +
    at(0, -17, leaves(green), 0.95, -10) +
    at(0, -9, leaves("leaf"), 1.12, 12) +
    at(0, -1, leaves(green), 1.1, -5);
  return stage === 1
    ? at(0, 0, canopy, 0.86)
    : canopy + at(0, 0, buds[kind], stage === 2 ? 0.52 : 1);
}

function bed(kind, stage) {
  const wood =
    rect(3, 28, 154, 88, 10, "bark", "#693f2f", 2) +
    rect(7, 31, 146, 78, 8, "earth", "#814a2b") +
    path("M8 111 L152 111", "none", "#ffdf97", 2);
  const pegs = [3, 149]
    .map((x) =>
      [24, 106]
        .map(
          (y) =>
            rect(x, y, 9, 13, 2, "bark", "#73442e") +
            oval(x + 4.5, y + 2, 4, 2.3, "#ffe099", "#88532a", 1),
        )
        .join(""),
    )
    .join("");
  return (
    wood +
    repeat(3, (j) =>
      at(
        0,
        41 + j * 26,
        rect(10, -7, 140, 21, 9, "#693e33") +
          rect(10, -10, 140, 20, 9, "earth") +
          repeat(8, (i) => oval(15 + i * 17 + (j % 2) * 5, (i % 3) * 3, 2, 1.2, "#d29965")) +
          repeat(4, (i) => {
            const x = 26 + 35 * i + ((i + j) % 3) - 1;
            return (
              oval(x, 3, 14, 4, "#5a3429") +
              (stage < 0
                ? oval(x, 1, 3, 1.6, "#eec584")
                : at(
                    x,
                    2,
                    plant(kind, stage),
                    0.73 + ((i + j) % 3) * 0.035,
                    ((i * 3 + j) % 5) * 4 - 8,
                  ))
            );
          }),
      ),
    ) +
    pegs
  );
}

await save("bed", 160, 120, bed("berry", -1), 288);
await save("sprouts", 160, 120, bed("berry", 0), 288);
await save("leaves", 160, 120, bed("berry", 1), 288);
for (const kind of Object.keys(buds)) {
  await save(kind, 64, 64, at(32, 59, plant(kind, 3), 1.13));
  await save(kind + "-bloom", 160, 120, bed(kind, 2), 288);
  await save(kind + "-ripe", 160, 120, bed(kind, 3), 288);
}

// Cuve en verre, cercles en bois et robinet de laiton. La ligne d'eau descend avec le stock.
function tank(stage) {
  const y = 78 - stage * 13;
  return (
    oval(47, 104, 39, 9, "#313d3f55") +
    [20, 62].map((x) => rect(x, 72, 12, 34, 3, "bark", "#674031", 2)).join("") +
    path("M11 23 L11 80 C11 97 82 97 82 80 L82 23Z", "tank", "#395067", 2) +
    (stage
      ? path(`M14 ${y}v${80 - y} C14 92 79 92 79 80 V${y}Z`, "water", "none") +
        oval(46.5, y, 32.5, 8, "water", "#d8ffff", 1.6)
      : "") +
    path("M21 39 L21 64 M21 70 L21 73", "none", "#f3ffff", 3.7) +
    [13, 72]
      .map((top) =>
        at(
          0,
          top,
          path("M9 4 C8 17 85 17 84 4 V13 C84 28 9 28 9 13Z", "bark", "#6a4532", 2) +
            [16, 36, 55, 76]
              .map((x) => oval(x, x < 20 || x > 65 ? 12 : 16, 1.5, 1.5, "#75432c"))
              .join(""),
        ),
      )
      .join("") +
    oval(46.5, 17, 37.5, 12, "bark", "#673e2f", 2) +
    oval(46.5, 17, 31, 8, "metal", "#674332") +
    (stage === 4 ? oval(46, 18, 29, 6, "water") : "") +
    path(
      "M48 43 C46 48 39 52 39 59 A9 9 0 0 0 57 59 C57 52 50 48 48 43Z",
      "#f1ffff",
      "#3892b5",
      1.5,
    ) +
    oval(71, 76, 7, 8, "sun", "#683f28") +
    path("M69 72 H84 Q92 72 92 81 V86 H83 V81 H69Z", "sun", "#6b4528", 2) +
    rect(73, 66, 5, 8, 2, "metal", "#523637") +
    rect(67, 63, 17, 5, 2, "berry", "#763e28")
  );
}
for (let i = 0; i < 5; i++) await save("cistern-" + i, 96, 114, tank(i), 192);

const sun =
  repeat(8, (i) => at(0, 0, rect(-3, -29, 6, 9, 3, "sun", "#e48a24", 1.3), 1, 45 * i)) +
  oval(0, 0, 16, 16, "sun", "#e99827", 2) +
  path("M-10 -4Q-9 -9 -4 -10", "none", "#fff9cc", 3);
const cloud = (tone) =>
  path("M14 42 C-2 42 0 22 13 22 C16 4 41 4 44 20 C61 16 69 40 51 42Z", tone, "#58678d", 1.8);
const symbols = {
  sunny: at(32, 32, sun),
  moon:
    path("M38 5 A27 27 0 1 0 59 42 A26 26 0 0 1 38 5", "sun", "#ba7b39", 2) +
    at(46, 20, star, 0.53),
  cloudy: at(38, 24, sun, 0.74) + at(0, 10, cloud("cloud")),
  rain:
    cloud("storm") +
    repeat(3, (i) =>
      at(
        16 + i * 15,
        49 + (i % 2) * 4,
        path("M0 -4 Q-10 8 -1 9 Q7 9 0 -4", "water", "#3888bb", 1.4),
        1,
        16,
      ),
    ),
  storm: cloud("storm") + path("M31 27 H45 L36 40 H45 L23 62 L28 46 H19Z", "sun", "#8f5a37", 1.6),
  snow:
    cloud("cloud") +
    [15, 33, 51]
      .map((x, i) =>
        at(
          x,
          50 + (i % 2) * 4,
          repeat(3, (j) => at(0, 0, path("M0 -6V6", "none", "#59addc", 3), 1, j * 60)),
        ),
      )
      .join(""),
  drought:
    at(32, 27, sun, 0.88) +
    path("M4 54 L14 40 H52 L60 54 Q61 58 54 58 H10 Q3 58 4 54Z", "bark", "#874e34") +
    path("M25 40L30 47L24 50L31 58M30 47L40 48L45 40M40 48L45 52", "none", "#824a2f", 2.4),
};
for (const [id, body] of Object.entries(symbols)) await save("weather-" + id, 64, 64, body, 112);
