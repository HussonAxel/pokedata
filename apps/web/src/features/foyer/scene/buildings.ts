import {
  BUILDINGS,
  FOOTPRINTS,
  buildingStatus,
  cisternCapacity,
  gardenStatus,
  gardenYield,
  CROPS,
  isStructure,
  levelOf,
  placedName,
  productionKind,
  productionRate,
  servedBuildings,
  slotsForLevel,
  type BuildingKind,
  type ColonyPlan,
  type Dex,
  type GameState,
  type Placed,
  type ResourceId,
} from "@pokedata/game";
import * as Phaser from "phaser";

import { artOf, farmingSprite, propsAt, type Art } from "./art";
import { glyphKey, type Glyph } from "./glyphs";
import { DEPTH, TILE, px } from "./units";

/** Un objet dessiné, avec sa place dans l'emprise du bâtiment (en pixels). */
interface Part {
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  dx: number;
  dy: number;
}

export interface Drawn {
  placed: Placed;
  level: number;
  parts: Part[];
  glows: { image: Phaser.GameObjects.Image; dx: number; dy: number }[];
  smoke?: Phaser.GameObjects.Particles.ParticleEmitter;
  smokeAt?: { x: number; y: number };
  hit: Phaser.GameObjects.Zone;
  label: Phaser.GameObjects.Container;
  text: Phaser.GameObjects.Text;
  pill: Phaser.GameObjects.Graphics;
  status: Phaser.GameObjects.Image;
  /** Hauteur du plus grand objet au-dessus de l'emprise, pour poser l'étiquette. */
  top: number;
  busy: boolean;
  growth?: { progress: number; resource: ResourceId; amount: number; at: number };
}

const STATUS_GLYPHS: Partial<Record<ReturnType<typeof buildingStatus>, Glyph>> = {
  paused: "paused",
  empty: "empty",
  full: "full",
  starved: "starved",
  resting: "resting",
};

/** Taille des étiquettes, en pixels d'écran. */
const LABEL_SIZE = 13;

/** Pose les objets d'une construction ; sert aussi au fantôme de placement. */
export function createParts(scene: Phaser.Scene, art: Art, level: number, animate: boolean) {
  return propsAt(art, level).map((entry): Part => {
    const image = scene.add.image(0, 0, `decor-${entry.sprite}`).setOrigin(0.5, 1);
    const scale = px(entry.w) / image.width;
    image.setScale(scale).setFlipX(!!entry.flip);
    const shadow = scene.add
      .image(0, 0, "shadow")
      .setDisplaySize(px(entry.w) * 1.02, Math.min(30, px(entry.w) * 0.32))
      .setDepth(DEPTH.shadows);
    if (animate && entry.motion === "sway") {
      scene.tweens.add({
        targets: image,
        angle: { from: -1.1, to: 1.1 },
        duration: 2200 + Math.random() * 1400,
        delay: Math.random() * 1500,
        ease: "Sine.InOut",
        yoyo: true,
        repeat: -1,
      });
    } else if (animate && entry.motion === "pulse") {
      scene.tweens.add({
        targets: image,
        scaleY: { from: scale * 0.97, to: scale * 1.05 },
        duration: 420,
        ease: "Sine.InOut",
        yoyo: true,
        repeat: -1,
      });
    }
    return { image, shadow, dx: px(entry.x), dy: px(entry.y) };
  });
}

export class Buildings {
  readonly drawn = new Map<string, Drawn>();
  private scene: Phaser.Scene;
  private density: number;
  private still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private nightness = 0;
  /** Bâtiment survolé ou choisi : son étiquette se montre toujours. */
  focus: string | null = null;

  constructor(scene: Phaser.Scene, density: number) {
    this.scene = scene;
    this.density = density;
  }

  sync(state: GameState, plan: ColonyPlan, dragging: string | null) {
    const seen = new Set<string>();
    for (const placed of state.domain.placed) {
      seen.add(placed.id);
      const level = levelOf(state, placed.id);
      let entry = this.drawn.get(placed.id);
      if (entry && entry.level !== level) {
        this.remove(entry);
        entry = undefined;
      }
      if (!entry) {
        const fresh = this.add(placed, level);
        this.position(fresh, placed.x, placed.y);
      } else if (
        dragging !== placed.id &&
        (entry.placed.x !== placed.x || entry.placed.y !== placed.y)
      ) {
        entry.placed = { ...placed };
        this.position(entry, placed.x, placed.y);
      }
      this.refresh(state, plan, this.drawn.get(placed.id)!);
    }
    for (const [id, entry] of this.drawn) if (!seen.has(id)) this.remove(entry);
  }

  private add(placed: Placed, level: number): Drawn {
    const { scene } = this;
    const { w, h } = FOOTPRINTS[placed.kind];
    const art = artOf(placed.kind, placed.id);
    const parts = createParts(scene, art, level, !this.still);
    const top = Math.max(0, ...parts.map(({ image, dy }) => image.displayHeight - dy));
    const glows = (art.lights ?? [])
      .filter((light) => level >= (light.from ?? 1))
      .map((light) => ({
        image: scene.add
          .image(0, 0, "glow")
          .setDisplaySize(px(light.r * 2), px(light.r * 2))
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(DEPTH.glow)
          .setAlpha(this.nightness * 0.6),
        dx: px(light.x),
        dy: px(light.y),
      }));
    const smoke =
      art.smoke && !this.still
        ? scene.add.particles(0, 0, "puff", {
            lifespan: 2600,
            speedY: { min: -26, max: -14 },
            speedX: { min: -5, max: 9 },
            scale: { start: 0.12, end: 0.42 },
            alpha: { start: 0.55, end: 0 },
            frequency: 420,
          })
        : undefined;
    const hit = scene.add
      .zone(0, 0, px(w), px(h))
      .setOrigin(0)
      .setInteractive({ useHandCursor: true })
      .setData("building", placed.id);
    const pill = scene.add.graphics();
    const text = scene.add
      .text(0, 0, "", {
        fontFamily: "Figtree, system-ui, sans-serif",
        fontSize: `${LABEL_SIZE * this.density}px`,
        fontStyle: "600",
        color: "#ffffff",
      })
      .setOrigin(0.5);
    const status = scene.add.image(0, 0, glyphKey("empty")).setVisible(false);
    const label = scene.add.container(0, 0, [pill, text, status]).setDepth(DEPTH.labels);
    const entry: Drawn = {
      placed: { ...placed },
      level,
      parts,
      glows,
      smoke,
      smokeAt: art.smoke,
      hit,
      label,
      text,
      pill,
      status,
      top,
      busy: true,
    };
    this.drawn.set(placed.id, entry);
    return entry;
  }

  position(entry: Drawn, x: number, y: number) {
    const { h } = FOOTPRINTS[entry.placed.kind];
    for (const { image, shadow, dx, dy } of entry.parts) {
      image.setPosition(px(x) + dx, px(y) + dy).setDepth(DEPTH.sprites + px(y) + dy);
      shadow.setPosition(px(x) + dx, px(y) + dy - 3);
    }
    for (const { image, dx, dy } of entry.glows) image.setPosition(px(x) + dx, px(y) + dy);
    if (entry.smoke && entry.smokeAt) {
      entry.smoke
        .setPosition(px(x + entry.smokeAt.x), px(y + entry.smokeAt.y))
        .setDepth(DEPTH.sprites + px(y + h));
    }
    entry.hit.setPosition(px(x), px(y)).setDepth(DEPTH.sprites + px(y));
    entry.label.setData("x", px(x + FOOTPRINTS[entry.placed.kind].w / 2)).setData("y", px(y));
  }

  setAlpha(entry: Drawn, alpha: number) {
    for (const { image, shadow } of entry.parts) {
      image.setAlpha(alpha);
      shadow.setAlpha(alpha);
    }
  }

  /** Étiquette et bulle d'état, d'après la partie. */
  private refresh(state: GameState, plan: ColonyPlan, entry: Drawn) {
    const { id, kind } = entry.placed;
    const production = productionKind(state, id);
    let label = placedName(state, id);
    let glyph: Glyph | undefined;
    if (production) {
      const workers = state.mons.filter((mon) => mon.job === id).length;
      label += `  ${workers}/${slotsForLevel(entry.level)}`;
      const status = buildingStatus(state, id);
      glyph = STATUS_GLYPHS[status];
      entry.busy = status === "working";
    } else if (kind === "garden" || kind === "cistern") {
      const sprite = entry.parts[0]!.image;
      const key = `decor-${farmingSprite(state, id)}`;
      if (sprite.texture.key !== key) sprite.setTexture(key);
      if (kind === "garden") {
        const bed = state.gardens[id]!;
        const status = gardenStatus(state, id);
        glyph =
          status === "ready"
            ? "harvest"
            : status === "dry"
              ? "water"
              : status === "empty"
                ? "seed"
                : status === "full"
                  ? "full"
                  : undefined;
        if (bed.crop) {
          const crop = CROPS[bed.crop];
          label = `${crop.name}  ${Math.floor(bed.growth * 100)} %`;
          // La rotation peut déjà avoir changé de semence. Animer le produit récolté, une
          // seule fois, sans rejouer les cueillettes d'un long rattrapage hors ligne.
          const previous = entry.growth;
          if (
            !this.still &&
            previous &&
            bed.growth < previous.progress &&
            state.lastTick - previous.at < 10_000
          ) {
            this.showGain(entry, previous.resource, previous.amount, 0);
          }
          entry.growth = {
            progress: bed.growth,
            resource: crop.product,
            amount: gardenYield(state, id),
            at: state.lastTick,
          };
        }
      } else label = `Eau  ${Math.floor(state.cisterns[id]!)}/${cisternCapacity(state, id)}`;
    } else if (kind === "daycare") {
      const eggs = state.daycare.eggs.length;
      label += `  ${state.daycare.parents.length}/2`;
      if (eggs > 0) label += `, ${eggs} œuf${eggs > 1 ? "s" : ""}`;
      if (state.daycare.eggs.some((egg) => egg.hatch <= 0)) glyph = "egg";
    } else if (plan.closed.has(id)) {
      glyph = "closed";
      entry.busy = false;
    } else entry.busy = true;
    if (entry.smoke) entry.smoke.emitting = entry.busy;
    entry.status.setVisible(!!glyph);
    if (glyph) entry.status.setTexture(glyphKey(glyph));
    if (entry.text.text === label) return;
    entry.text.setText(label);
    const padX = 8 * this.density;
    const height = 22 * this.density;
    const width = entry.text.width + padX * 2;
    entry.pill
      .clear()
      .fillStyle(0x1f2a24, 0.78)
      .fillRoundedRect(-width / 2, -height / 2, width, height, height / 2);
  }

  /**
   * Les étiquettes gardent la même taille à l'écran quel que soit le zoom. Celles des abris,
   * loisirs et décors ne se montrent qu'au survol ; de loin, il ne reste que les bulles.
   */
  layoutLabels(camera: Phaser.Cameras.Scene2D.Camera, farming: boolean) {
    const scale = 1 / camera.zoom;
    const tile = (TILE * camera.zoom) / this.density;
    const view = camera.worldView;
    for (const [id, entry] of this.drawn) {
      const focused = this.focus === id;
      const field = entry.placed.kind === "garden" || entry.placed.kind === "cistern";
      const named =
        focused || (farming ? field && tile >= 32 : !isStructure(entry.placed.kind) && tile >= 15);
      entry.pill.setVisible(named);
      entry.text.setVisible(named);
      const x = entry.label.getData("x") as number;
      const y = (entry.label.getData("y") as number) - Math.min(entry.top, px(1.2)) * 0.6;
      const inset = (named && entry.status.visible ? 41 : 16) * this.density * scale;
      // Un bâtiment à moitié sorti de la vue ne garde pas son étiquette collée au bord.
      entry.label.setVisible(focused || ((!farming || field) && x >= view.x && x <= view.right));
      const half = named ? (entry.text.width / 2 + 10 * this.density) * scale : 0;
      entry.label.setScale(scale).setPosition(
        // Au bord de la vue, l'étiquette se décale pour rester lisible en entier.
        Phaser.Math.Clamp(x, view.x + half, Math.max(view.x + half, view.right - half)),
        y >= view.y
          ? Math.max(view.y + inset, y - 13 * this.density * scale)
          : y - 13 * this.density * scale,
      );
      entry.status
        .setPosition(0, named ? -25 * this.density : 0)
        .setScale((focused || tile >= 15 ? 0.42 : 0.32) * this.density);
      entry.label.setDepth(DEPTH.labels + (focused ? 1 : 0));
    }
  }

  setNight(nightness: number) {
    this.nightness = nightness;
    for (const entry of this.drawn.values()) {
      for (const { image } of entry.glows) image.setAlpha(nightness * 0.6);
    }
  }

  /** « +4 » qui s'élève au-dessus de chaque bâtiment qui produit. */
  showGains(state: GameState, dex: Dex, seconds: number) {
    if (this.still) return;
    const served = servedBuildings(state);
    for (const [id, entry] of this.drawn) {
      const kind = productionKind(state, id);
      if (!kind || !entry.busy) continue;
      const amount = productionRate(state, dex, id, served) * seconds;
      if (amount < 0.5) continue;
      this.showGain(entry, BUILDINGS[kind].produces, amount, Math.random() * 1600);
    }
  }

  private showGain(entry: Drawn, resource: ResourceId, amount: number, delay: number) {
    const { w } = FOOTPRINTS[entry.placed.kind];
    const icon = this.scene.add.image(-14, 0, `res-${resource}`);
    icon.setScale(26 / Math.max(icon.width, icon.height));
    const text = this.scene.add
      .text(2, 0, `+${Math.round(amount)}`, {
        fontFamily: "Figtree, system-ui, sans-serif",
        fontSize: "20px",
        fontStyle: "700",
        color: "#ffffff",
        stroke: "#2c4030",
        strokeThickness: 5,
      })
      .setOrigin(0, 0.5);
    const rise = this.scene.add
      .container(px(entry.placed.x + w / 2), px(entry.placed.y + 1), [icon, text])
      .setDepth(DEPTH.emotes)
      .setAlpha(0);
    this.scene.tweens.chain({
      targets: rise,
      tweens: [
        { alpha: 1, y: "-=14", duration: 260, delay },
        { y: "-=34", duration: 1100 },
        { alpha: 0, y: "-=10", duration: 300 },
      ],
      onComplete: () => rise.destroy(),
    });
  }

  private remove(entry: Drawn) {
    for (const { image, shadow } of entry.parts) {
      this.scene.tweens.killTweensOf(image);
      image.destroy();
      shadow.destroy();
    }
    for (const { image } of entry.glows) image.destroy();
    entry.smoke?.destroy();
    entry.hit.destroy();
    entry.label.destroy();
    this.drawn.delete(entry.placed.id);
  }
}

/** Les bâtiments d'un type, à leur premier niveau, pour le fantôme de placement. */
export const createGhost = (scene: Phaser.Scene, kind: BuildingKind) =>
  createParts(scene, artOf(kind), 1, false);
