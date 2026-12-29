import type * as Phaser from "phaser";

/*
 * Petites bulles posées sur la carte : état d'un bâtiment, envie d'un Pokémon. Les tracés
 * sont ceux de lucide, la bibliothèque d'icônes de l'interface.
 */

const GLYPHS = {
  water: {
    tone: "#357fb2",
    path: "M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0c0-5-5-9-7-13 M9 15q0 3 3 3",
  },
  harvest: { tone: "#378448", path: "M3 11h18l-3 9H6Z M7 11l4-7 M17 11l-4-7 M10 15v2 M14 15v2" },
  seed: { tone: "#578136", path: "M12 21v-7Q3 14 3 6Q12 6 12 14 Q12 4 21 4 Q21 12 12 14 M6 21H18" },
  paused: { tone: "#5b6475", path: "M7 5v14 M17 5v14" },
  full: {
    tone: "#b26a12",
    path: "M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z M12 22V12 M3.3 7l8.7 5 8.7-5",
  },
  empty: {
    tone: "#5b6475",
    path: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M19 8v6 M22 11h-6",
  },
  starved: {
    tone: "#c8412f",
    path: "M21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z M12 9v4 M12 17h.01",
  },
  resting: { tone: "#4d63b6", path: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" },
  closed: { tone: "#c8412f", path: "M18 6L6 18 M6 6l12 12" },
  egg: {
    tone: "#2f8f57",
    path: "M12 22c-4.4 0-8-3.6-8-8.3C4 8.700 7.500 2 12 2s8 6.700 8 11.700c0 4.700-3.600 8.300-8 8.300z",
  },
  heart: {
    tone: "#d8476c",
    path: "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z",
  },
  bed: { tone: "#8a5a2b", path: "M2 4v16 M2 8h18a2 2 0 0 1 2 2v10 M2 17h20 M6 8v9" },
  sleep: { tone: "#4d63b6", path: "M5 5h7l-7 8h7 M14 12h5l-5 7h5" },
} as const;

export type Glyph = keyof typeof GLYPHS;

const SIZE = 72;

/** Bulle blanche vide, pour y poser une image (une baie, une bouteille). */
export const BUBBLE = "glyph-bubble";
export const glyphKey = (glyph: Glyph) => `glyph-${glyph}`;

export function createGlyphs(scene: Phaser.Scene) {
  const bubble = (key: string, paint?: (context: CanvasRenderingContext2D) => void) => {
    const texture = scene.textures.createCanvas(key, SIZE, SIZE);
    if (!texture) return;
    const context = texture.getContext();
    const center = SIZE / 2;
    context.shadowColor = "rgba(20, 30, 50, 0.35)";
    context.shadowBlur = 8;
    context.shadowOffsetY = 2;
    context.fillStyle = "#ffffff";
    context.beginPath();
    context.arc(center, center, 28, 0, Math.PI * 2);
    context.fill();
    context.shadowColor = "transparent";
    paint?.(context);
    texture.refresh();
  };
  bubble(BUBBLE);
  for (const [name, { tone, path }] of Object.entries(GLYPHS)) {
    bubble(glyphKey(name as Glyph), (context) => {
      const scale = 1.4;
      context.translate(SIZE / 2 - 12 * scale, SIZE / 2 - 12 * scale);
      context.scale(scale, scale);
      context.strokeStyle = tone;
      context.lineWidth = 2.4;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.stroke(new Path2D(path));
    });
  }

  /** Dégradé radial : ombres sous les objets, lueurs la nuit, bouffées de fumée. */
  const radial = (key: string, stops: [number, string][]) => {
    const texture = scene.textures.createCanvas(key, 128, 128);
    if (!texture) return;
    const context = texture.getContext();
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [offset, colour] of stops) gradient.addColorStop(offset, colour);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    texture.refresh();
  };
  radial("shadow", [
    [0, "rgba(28, 54, 30, 0.5)"],
    [0.55, "rgba(28, 54, 30, 0.34)"],
    [1, "rgba(28, 54, 30, 0)"],
  ]);
  radial("glow", [
    [0, "rgba(255, 214, 140, 0.95)"],
    [0.35, "rgba(255, 190, 100, 0.45)"],
    [1, "rgba(255, 170, 80, 0)"],
  ]);
  radial("puff", [
    [0, "rgba(255, 255, 255, 0.85)"],
    [0.6, "rgba(255, 255, 255, 0.45)"],
    [1, "rgba(255, 255, 255, 0)"],
  ]);
}
