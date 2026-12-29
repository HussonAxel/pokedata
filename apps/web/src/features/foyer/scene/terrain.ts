import {
  FOOTPRINTS,
  PLOTS_X,
  PLOTS_Y,
  PLOT_H,
  PLOT_W,
  WORLD_W,
  isStructure,
  tileIndex,
  type GameState,
  type Placed,
} from "@pokedata/game";
import type * as Phaser from "phaser";

import { artOf, type Ground } from "./art";
import { DEPTH, TILE, WORLD_PX_H, WORLD_PX_W, px, seeded } from "./units";

/*
 * Le sol : une prairie d'un seul tenant, puis une image par parcelle où se dessinent la
 * prairie sauvage, les cours des bâtiments et les chemins. Ne se redessine que la parcelle
 * qui change : tracer un chemin reste fluide.
 */

const CHUNK_W = px(PLOT_W);
const CHUNK_H = px(PLOT_H);
/** Largeur de la lisière irrégulière entre la prairie sauvage et le domaine. */
const FRINGE = 30;

type Context = CanvasRenderingContext2D;

export class Terrain {
  private scene: Phaser.Scene;
  private keys = new Map<number, string>();
  private patterns = new Map<string, CanvasPattern>();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const grass = scene.add
      .tileSprite(0, 0, WORLD_PX_W, WORLD_PX_H, "ground-grass")
      .setOrigin(0)
      .setDepth(DEPTH.grass);
    grass.setTileScale(0.8);
    for (let index = 0; index < PLOTS_X * PLOTS_Y; index++) {
      scene.textures.createCanvas(`terrain-${index}`, CHUNK_W, CHUNK_H);
      scene.add
        .image(
          (index % PLOTS_X) * CHUNK_W,
          Math.floor(index / PLOTS_X) * CHUNK_H,
          `terrain-${index}`,
        )
        .setOrigin(0)
        .setDepth(DEPTH.terrain);
    }
  }

  private pattern(context: Context, name: string, scale: number) {
    const known = this.patterns.get(name);
    if (known) return known;
    const image = this.scene.textures.get(`ground-${name}`).getSourceImage() as HTMLImageElement;
    const pattern = context.createPattern(image, "repeat")!;
    pattern.setTransform(new DOMMatrix().scale(scale));
    this.patterns.set(name, pattern);
    return pattern;
  }

  /** Redessine les parcelles dont quelque chose a changé. */
  update(state: GameState) {
    const owned = new Set(state.domain.plots);
    const paths = new Set(state.domain.paths);
    const yards = state.domain.placed.filter((entry) => artOf(entry.kind, entry.id).ground);
    const built = new Set<number>();
    for (const { kind, x, y } of state.domain.placed) {
      // Un chemin se raccorde à une cour, pas à un buisson.
      if (isStructure(kind) && !artOf(kind).ground) continue;
      const { w, h } = FOOTPRINTS[kind];
      for (let ty = y; ty < y + h; ty++) {
        for (let tx = x; tx < x + w; tx++) built.add(tileIndex(tx, ty));
      }
    }
    for (let index = 0; index < PLOTS_X * PLOTS_Y; index++) {
      const col = index % PLOTS_X;
      const row = Math.floor(index / PLOTS_X);
      const x0 = col * PLOT_W;
      const y0 = row * PLOT_H;
      const near = (x: number, y: number, w = 1, h = 1) =>
        x + w >= x0 - 1 && x <= x0 + PLOT_W + 1 && y + h >= y0 - 1 && y <= y0 + PLOT_H + 1;
      const localYards = yards.filter(({ kind, x, y }) =>
        near(x, y, FOOTPRINTS[kind].w, FOOTPRINTS[kind].h),
      );
      const localPaths = state.domain.paths.filter((tile) =>
        near(tile % WORLD_W, Math.floor(tile / WORLD_W)),
      );
      const neighbours = [-1, 0, 1].flatMap((dy) =>
        [-1, 0, 1].map((dx) =>
          col + dx < 0 || col + dx >= PLOTS_X || row + dy < 0 || row + dy >= PLOTS_Y
            ? "x"
            : owned.has(index + dx + dy * PLOTS_X)
              ? "1"
              : "0",
        ),
      );
      const key = [
        neighbours.join(""),
        localPaths.join(),
        localYards.map(({ kind, x, y }) => `${kind}@${x},${y}`).join(),
      ].join("|");
      if (this.keys.get(index) === key) continue;
      this.keys.set(index, key);
      this.draw(index, { owned, paths, built, localYards, localPaths });
    }
  }

  private draw(
    index: number,
    data: {
      owned: ReadonlySet<number>;
      paths: ReadonlySet<number>;
      built: ReadonlySet<number>;
      localYards: Placed[];
      localPaths: number[];
    },
  ) {
    const texture = this.scene.textures.get(`terrain-${index}`) as Phaser.Textures.CanvasTexture;
    const context = texture.getContext();
    const col = index % PLOTS_X;
    const row = Math.floor(index / PLOTS_X);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, CHUNK_W, CHUNK_H);
    // Tout se dessine en coordonnées du monde : les motifs se raccordent d'une parcelle à l'autre.
    context.translate(-col * CHUNK_W, -row * CHUNK_H);
    this.drawWild(context, col, row, data.owned);
    for (const placed of data.localYards) this.drawYard(context, placed);
    this.drawPaths(context, data.localPaths, data.paths, data.built);
    texture.refresh();
  }

  /** Prairie sauvage des parcelles à vendre, avec une lisière en bosses. */
  private drawWild(context: Context, col: number, row: number, owned: ReadonlySet<number>) {
    const wild = this.pattern(context, "wild", 0.8);
    const shapes = new Path2D();
    const shade = new Path2D();
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const c = col + dx;
        const r = row + dy;
        if (c < 0 || c >= PLOTS_X || r < 0 || r >= PLOTS_Y) continue;
        const plot = r * PLOTS_X + c;
        if (owned.has(plot)) continue;
        const x = c * CHUNK_W;
        const y = r * CHUNK_H;
        shapes.rect(x, y, CHUNK_W, CHUNK_H);
        const random = seeded(plot * 977 + 5);
        const bump = (bx: number, by: number) => {
          const radius = 14 + random() * FRINGE;
          shapes.moveTo(bx + radius, by);
          shapes.arc(bx, by, radius, 0, Math.PI * 2);
          shade.moveTo(bx + radius + 5, by + 4);
          shade.arc(bx, by + 4, radius + 5, 0, Math.PI * 2);
        };
        for (let along = 0; along <= CHUNK_W; along += 34) {
          bump(x + along, y);
          bump(x + along, y + CHUNK_H);
        }
        for (let along = 0; along <= CHUNK_H; along += 34) {
          bump(x, y + along);
          bump(x + CHUNK_W, y + along);
        }
      }
    }
    context.fillStyle = "rgba(38, 84, 46, 0.35)";
    context.fill(shade);
    context.fillStyle = wild;
    context.fill(shapes);
  }

  private drawYard(context: Context, placed: Placed) {
    const { w, h } = FOOTPRINTS[placed.kind];
    const ground = artOf(placed.kind, placed.id).ground!;
    const x = px(placed.x);
    const y = px(placed.y);
    if (ground === "sand" || ground === "paving") {
      const yard = new Path2D();
      yard.roundRect(x + 3, y + 3, px(w) - 6, px(h) - 6, 20);
      this.fillGround(context, yard, ground);
      return;
    }
    this.drawPond(context, ground, x, y, px(w), px(h));
  }

  private fillGround(context: Context, shape: Path2D, ground: Ground) {
    const paving = ground === "paving";
    context.lineJoin = "round";
    context.strokeStyle = paving ? "rgba(126, 112, 92, 0.55)" : "rgba(150, 112, 58, 0.5)";
    context.lineWidth = 7;
    context.stroke(shape);
    context.fillStyle = this.pattern(context, paving ? "paving" : "sand", paving ? 0.75 : 0.7);
    context.fill(shape);
  }

  /** Un bassin : berge de pierre ou de sable, eau en deux tons et reflets. */
  private drawPond(context: Context, ground: Ground, x: number, y: number, w: number, h: number) {
    const spring = ground === "spring";
    const inset = spring ? 0.06 : 0.04;
    const cx = x + w * (spring ? 0.42 : 0.5);
    const cy = y + h * (spring ? 0.55 : 0.55);
    const rx = w * ((spring ? 0.4 : 0.5) - inset);
    const ry = h * ((spring ? 0.42 : 0.44) - inset);
    const blob = (grow: number) => {
      const shape = new Path2D();
      const points = 26;
      for (let index = 0; index < points; index++) {
        const angle = (index / points) * Math.PI * 2;
        const wobble = spring ? 1 + 0.05 * Math.sin(angle * 3 + 1) + 0.03 * Math.cos(angle * 5) : 1;
        const bx = cx + Math.cos(angle) * (rx + grow) * wobble;
        const by = cy + Math.sin(angle) * (ry + grow) * wobble;
        if (index === 0) shape.moveTo(bx, by);
        else shape.lineTo(bx, by);
      }
      shape.closePath();
      return shape;
    };
    this.fillGround(context, blob(9), spring ? "sand" : "paving");
    context.fillStyle = "#3f9fd0";
    context.fill(blob(0));
    context.fillStyle = "#5cbbe4";
    const inner = blob(-7);
    context.save();
    context.translate(0, 5);
    context.fill(inner);
    context.restore();
    context.strokeStyle = "rgba(255, 255, 255, 0.55)";
    context.lineWidth = 3;
    context.lineCap = "round";
    for (const [dx, dy, length] of [
      [-0.35, -0.1, 0.22],
      [0.15, 0.3, 0.26],
      [0.05, -0.35, 0.16],
    ] as const) {
      context.beginPath();
      context.moveTo(cx + rx * dx, cy + ry * dy);
      context.quadraticCurveTo(
        cx + rx * (dx + length / 2),
        cy + ry * dy - 4,
        cx + rx * (dx + length),
        cy + ry * dy,
      );
      context.stroke();
    }
  }

  /** Chemins de sable : les coins extérieurs s'arrondissent, le reste se raccorde. */
  private drawPaths(
    context: Context,
    tiles: number[],
    paths: ReadonlySet<number>,
    built: ReadonlySet<number>,
  ) {
    if (tiles.length === 0) return;
    const joined = (x: number, y: number) => {
      const tile = tileIndex(x, y);
      return paths.has(tile) || built.has(tile);
    };
    const shape = new Path2D();
    for (const tile of tiles) {
      const x = tile % WORLD_W;
      const y = Math.floor(tile / WORLD_W);
      const [up, down, left, right] = [
        joined(x, y - 1),
        joined(x, y + 1),
        joined(x - 1, y),
        joined(x + 1, y),
      ];
      const radius = TILE * 0.42;
      // Un bord libre recule un peu : le chemin garde de l'herbe de chaque côté.
      const margin = 4;
      const x0 = px(x) + (left ? 0 : margin);
      const y0 = px(y) + (up ? 0 : margin);
      const x1 = px(x + 1) - (right ? 0 : margin);
      const y1 = px(y + 1) - (down ? 0 : margin);
      shape.roundRect(x0, y0, x1 - x0, y1 - y0, [
        up || left ? 0 : radius,
        up || right ? 0 : radius,
        down || right ? 0 : radius,
        down || left ? 0 : radius,
      ]);
    }
    this.fillGround(context, shape, "sand");
  }
}
