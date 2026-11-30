import type { BuildingId, GameState } from "@pokedata/game";
import { BUILDINGS, BUILDING_IDS, isDay, slotsForLevel } from "@pokedata/game";
import * as Phaser from "phaser";

import { shinySpriteUrl, spriteUrl } from "@/features/pokedex/sprites";

/*
 * Carte du domaine, en metatiles 16×16 de Pokémon Émeraude (scripts/foyer-assets.py).
 * Phaser ne fait que dessiner : l'état vient de React par `sync()`, et les clics
 * remontent par les callbacks `onSelectBuilding` / `onSelectMon`.
 *
 * Les Pokémon marchent avec les sprites de PMD SpriteCollab (8 directions) ; une
 * espèce absente de la collection retombe sur son sprite fixe.
 */

const TILE = 16;
export const MAP_COLS = 40;
export const MAP_ROWS = 31;

/** Index des tuiles de public/foyer/tiles.png. */
const GROUND = {
  grass: 0,
  sand: 1,
  tallGrass: 2,
  pinkFlowers: 3,
  yellowFlowers: 4,
  boulder: 5,
  redFlowers: 6,
} as const;

type Zone = { x: number; y: number; w: number; h: number };
/** Ce qu'on peut sélectionner sur la carte : un bâtiment de production ou la Pension. */
export type Plot = BuildingId | "daycare";
type ZoneId = Plot | "plaza";

/** Trois colonnes de 10 tuiles, trois rangées de 7, séparées par des chemins de sable. */
const zone = (col: number, row: number): Zone => ({
  x: 1 + col * 13,
  y: 1 + row * 10,
  w: 12,
  h: 9,
});
const ZONES: Record<ZoneId, Zone> = {
  orchard: zone(0, 0),
  spring: zone(1, 0),
  quarry: zone(2, 0),
  lab: zone(0, 1),
  plaza: zone(1, 1),
  generator: zone(2, 1),
  forge: zone(0, 2),
  spinnery: zone(1, 2),
  daycare: zone(2, 2),
};

/** Image de chaque bâtiment, posée sur la droite de sa parcelle. */
const BUILDING_IMAGE: Partial<Record<ZoneId, string>> = {
  spring: "spring",
  quarry: "quarry",
  lab: "lab",
  generator: "generator",
  forge: "forge",
  spinnery: "spinnery",
  plaza: "center",
  daycare: "daycare",
};

const SPRITE_COLLAB = "https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite";
/** Rangées d'un Walk-Anim.png de PMD : bas, bas-droite, droite, haut-droite, haut, haut-gauche, gauche, bas-gauche. */

interface Walker {
  uid: number;
  speciesId: number;
  shiny: boolean;
  zone: ZoneId;
  container: Phaser.GameObjects.Container;
  body?: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  animated: boolean;
  direction: number;
  tween?: Phaser.Tweens.Tween;
  resting: boolean;
  snore?: Phaser.GameObjects.Text;
}

export interface DomainCallbacks {
  onSelectBuilding: (id: Plot) => void;
  onSelectMon: (uid: number) => void;
}

const px = (tiles: number) => tiles * TILE;

/** Générateur déterministe : le décor est le même à chaque visite. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class DomainScene extends Phaser.Scene {
  private callbacks: DomainCallbacks;
  private walkers = new Map<number, Walker>();
  private labels = new Map<Plot, Phaser.GameObjects.Text>();
  /** Zone de promenade de chaque parcelle (à gauche du bâtiment), en pixels. */
  private walkAreas = new Map<ZoneId, Phaser.Geom.Rectangle>();
  private selection?: Phaser.GameObjects.Graphics;
  private night?: Phaser.GameObjects.Rectangle;
  /** Espèces dont le sprite PMD est chargé (true), manquant (false) ou en cours (absent). */
  private pmd = new Map<string, boolean>();
  private pending: GameState | null = null;
  private ready = false;

  constructor(callbacks: DomainCallbacks) {
    super("domain");
    this.callbacks = callbacks;
  }

  preload() {
    this.load.setCORS("anonymous");
    this.load.spritesheet("ground", "/foyer/tiles.png", { frameWidth: TILE, frameHeight: TILE });
    for (const name of new Set([...Object.values(BUILDING_IMAGE), "tree"])) {
      this.load.image(`building-${name}`, `/foyer/buildings/${name}.png`);
    }
  }

  create() {
    this.drawGround();
    for (const [id, area] of Object.entries(ZONES) as [ZoneId, Zone][]) this.drawZone(id, area);
    this.selection = this.add.graphics().setDepth(900);
    // Voile de nuit, sous les étiquettes : de 19 h à 7 h, heure locale.
    this.night = this.add
      .rectangle(0, 0, px(MAP_COLS), px(MAP_ROWS), 0x16234f, 0.38)
      .setOrigin(0)
      .setDepth(940)
      .setVisible(false);
    this.fitCamera();
    this.scale.on("resize", () => this.fitCamera());
    this.ready = true;
    if (this.pending) this.sync(this.pending);
  }

  private fitCamera() {
    const camera = this.cameras.main;
    const zoom = Math.min(camera.width / px(MAP_COLS), camera.height / px(MAP_ROWS));
    camera.setZoom(zoom);
    camera.centerOn(px(MAP_COLS) / 2, px(MAP_ROWS) / 2);
  }

  private tile(x: number, y: number, frame: number, depth = 0) {
    return this.add.image(px(x), px(y), "ground", frame).setOrigin(0).setDepth(depth);
  }

  private drawGround() {
    const random = seeded(2026);
    const inZone = (x: number, y: number) =>
      Object.values(ZONES).some(
        (area) => x >= area.x && x < area.x + area.w && y >= area.y && y < area.y + area.h,
      );
    for (let y = 0; y < MAP_ROWS; y++) {
      for (let x = 0; x < MAP_COLS; x++) {
        // Chemins de sable entre les parcelles ; le pourtour reste en prairie.
        const inside = x > 0 && y > 0 && x < MAP_COLS - 1 && y < MAP_ROWS - 1;
        const path = inside && (y === 10 || y === 20 || x === 13 || x === 26);
        this.tile(x, y, path ? GROUND.sand : GROUND.grass);
        // Quelques hautes herbes et fleurs hors des parcelles, le long des chemins.
        if (!path && !inZone(x, y)) {
          const roll = random();
          if (roll < 0.35) this.tile(x, y, GROUND.tallGrass, 1);
          else if (roll < 0.45) this.tile(x, y, GROUND.redFlowers, 1);
        }
      }
    }
  }

  private drawZone(id: ZoneId, area: Zone) {
    const bounds = new Phaser.Geom.Rectangle(px(area.x), px(area.y), px(area.w), px(area.h));
    const random = seeded(area.x * 31 + area.y);
    let walk = new Phaser.Geom.Rectangle(
      bounds.x + 4,
      bounds.y + 18,
      bounds.width - 8,
      bounds.height - 22,
    );

    if (id === "orchard") {
      // Le Verger : trois rangées d'arbres en quinconce à droite, des fleurs à gauche.
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          const tx = area.x + 5 + col * 2 + (row % 2);
          const ty = area.y + 2 + row * 2;
          if (tx + 2 > area.x + area.w - 1) continue;
          this.add
            .image(px(tx), px(ty), "building-tree")
            .setOrigin(0)
            .setDepth(px(ty + 2));
        }
      }
      for (let y = area.y + 2; y < area.y + area.h - 1; y++) {
        for (let x = area.x + 1; x < area.x + 5; x++) {
          if (random() < 0.3)
            this.tile(x, y, random() < 0.5 ? GROUND.pinkFlowers : GROUND.yellowFlowers, 1);
        }
      }
      walk = new Phaser.Geom.Rectangle(bounds.x + 4, bounds.y + 18, px(5) - 8, bounds.height - 22);
    }

    const image = BUILDING_IMAGE[id];
    if (image) {
      const texture = this.textures.get(`building-${image}`).getSourceImage();
      const width = texture.width;
      const height = texture.height;
      // Aligné sur la grille, à une tuile du bord droit, centré sous l'étiquette :
      // le bâtiment tient toujours entier dans sa parcelle.
      const bx = bounds.right - px(1) - width;
      const room = bounds.height - px(2) - height;
      const top = bounds.y + px(1) + Math.max(0, Math.floor(room / 2 / TILE) * TILE);
      this.add
        .image(bx, top, `building-${image}`)
        .setOrigin(0)
        .setDepth(top + height);
      walk = new Phaser.Geom.Rectangle(
        bounds.x + 4,
        bounds.y + 18,
        Math.max(px(2), bx - bounds.x - 8),
        bounds.height - 22,
      );
    }
    if (id === "quarry") {
      for (let i = 0; i < 4; i++) {
        this.tile(
          area.x + 1 + Math.floor(random() * 5),
          area.y + 2 + Math.floor(random() * 6),
          GROUND.boulder,
          1,
        );
      }
    }
    this.walkAreas.set(id, walk);

    // Contour discret de la parcelle et son étiquette.
    const frame = this.add.graphics().setDepth(2);
    frame
      .lineStyle(1, 0x3f6b2c, 0.45)
      .strokeRect(bounds.x + 0.5, bounds.y + 0.5, bounds.width - 1, bounds.height - 1);

    if (id === "daycare") {
      // Autour de la Pension, la prairie reste sauvage : hautes herbes sur le bas de la parcelle.
      for (let y = area.y + area.h - 3; y < area.y + area.h - 1; y++) {
        for (let x = area.x + 1; x < area.x + 6; x++) {
          this.tile(x, y, random() < 0.15 ? GROUND.redFlowers : GROUND.tallGrass, 1);
        }
      }
    }
    const label = this.add
      .text(bounds.x + 3, bounds.y + 3, id === "plaza" ? "Place" : "", {
        ...this.textStyle("#ffffff"),
        backgroundColor: "#1d2b1acc",
        padding: { x: 3, y: 1 },
      })
      .setResolution(4)
      .setDepth(950);
    if (id !== "plaza") this.labels.set(id, label);

    if (id !== "plaza") {
      const hit = this.add.zone(bounds.centerX, bounds.centerY, bounds.width, bounds.height);
      hit.setInteractive({ useHandCursor: true });
      hit.on("pointerdown", () => this.callbacks.onSelectBuilding(id));
    }
  }

  private textStyle(color: string): Phaser.Types.GameObjects.Text.TextStyle {
    return { fontFamily: "system-ui, sans-serif", fontSize: "8px", fontStyle: "bold", color };
  }

  /** Met la carte à jour depuis l'état du jeu ; appelée à chaque rendu React. */
  sync(state: GameState) {
    if (!this.ready) {
      this.pending = state;
      return;
    }
    this.night?.setVisible(!isDay(state.lastTick));
    const eggs = state.daycare.eggs.length;
    this.labels
      .get("daycare")
      ?.setText(
        `Pension · ${state.daycare.parents.length}/2${eggs ? ` · ${eggs} œuf${eggs > 1 ? "s" : ""}` : ""}`,
      );
    for (const id of BUILDING_IDS) {
      const workers = state.mons.filter((mon) => mon.job === id).length;
      const level = state.buildings[id];
      this.labels
        .get(id)
        ?.setText(`${BUILDINGS[id].name} · niv. ${level} · ${workers}/${slotsForLevel(level)}`);
    }

    const alive = new Set<number>();
    const away = new Set(state.run?.team.map((member) => member.uid));
    for (const mon of state.mons) {
      if (away.has(mon.uid)) continue;
      alive.add(mon.uid);
      const area: ZoneId = state.daycare.parents.includes(mon.uid)
        ? "daycare"
        : (mon.job ?? "plaza");
      const existing = this.walkers.get(mon.uid);
      if (existing && existing.speciesId === mon.speciesId && existing.shiny === mon.shiny) {
        if (existing.zone !== area) {
          existing.zone = area;
          this.walk(existing, true);
        }
        this.setResting(existing, mon.resting && !!mon.job);
        continue;
      }
      if (existing) this.removeWalker(existing);
      const walker = this.addWalker(mon.uid, mon.speciesId, mon.shiny, area);
      this.setResting(walker, mon.resting && !!mon.job);
    }
    for (const walker of this.walkers.values()) {
      if (!alive.has(walker.uid)) this.removeWalker(walker);
    }
  }

  highlight(id: Plot | null) {
    this.selection?.clear();
    if (!id || !this.selection) return;
    const area = ZONES[id];
    this.selection
      .lineStyle(2, 0xffffff, 1)
      .strokeRect(px(area.x) + 1, px(area.y) + 1, px(area.w) - 2, px(area.h) - 2);
  }

  private randomPoint(zoneId: ZoneId) {
    const area = this.walkAreas.get(zoneId)!;
    return new Phaser.Math.Vector2(
      Phaser.Math.Between(area.x, area.right),
      Phaser.Math.Between(area.y, area.bottom),
    );
  }

  private addWalker(uid: number, speciesId: number, shiny: boolean, zoneId: ZoneId): Walker {
    const start = this.randomPoint(zoneId);
    const container = this.add.container(start.x, start.y).setDepth(start.y);
    container.add(this.add.ellipse(0, 0, 14, 5, 0x000000, 0.25));
    container.setSize(24, 28).setInteractive({ useHandCursor: true });
    container.on(
      "pointerdown",
      (_pointer: unknown, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        this.callbacks.onSelectMon(uid);
      },
    );
    const walker: Walker = {
      uid,
      speciesId,
      shiny,
      zone: zoneId,
      container,
      animated: false,
      direction: 0,
      resting: false,
    };
    this.walkers.set(uid, walker);
    this.loadBody(walker);
    this.walk(walker, false);
    return walker;
  }

  /** Sprite de marche PMD si la collection l'a, sinon le sprite fixe de PokéAPI. */
  private loadBody(walker: Walker) {
    const id = walker.speciesId;
    // Les chromatiques ont leurs propres images, chez PMD comme chez PokéAPI.
    const variant = walker.shiny ? `${id}-shiny` : `${id}`;
    const pmdKey = `pmd-${variant}`;
    const staticKey = `static-${variant}`;
    const attach = () => {
      if (!walker.container.active || walker.body) return;
      if (this.pmd.get(variant)) {
        const frame = `${pmdKey}-0-0`;
        walker.body = this.add
          .sprite(0, 1, pmdKey, frame)
          .setOrigin(0.5, this.feetOrigin(pmdKey, frame));
        walker.animated = true;
      } else {
        walker.body = this.add
          .image(0, 1, staticKey)
          .setScale(0.4)
          .setOrigin(0.5, this.feetOrigin(staticKey));
      }
      walker.container.add(walker.body);
      this.face(walker, walker.direction, !!walker.tween?.isPlaying());
    };
    if (this.pmd.has(variant)) {
      if (this.pmd.get(variant) || this.textures.exists(staticKey)) attach();
      else this.loadStatic(id, walker.shiny, attach);
      return;
    }
    const folder = `${SPRITE_COLLAB}/${String(id).padStart(4, "0")}${walker.shiny ? "/0000/0001" : ""}`;
    const dataKey = `pmd-data-${variant}`;
    const fallback = () => {
      this.pmd.set(variant, false);
      this.loadStatic(id, walker.shiny, attach);
    };
    const onError = (file: Phaser.Loader.File) => {
      if (file.key !== pmdKey && file.key !== dataKey) return;
      this.load.off("loaderror", onError);
      fallback();
    };
    this.load.on("loaderror", onError);
    // Les dimensions d'une image de marche varient d'une espèce à l'autre : AnimData.xml les donne.
    this.load.xml(dataKey, `${folder}/AnimData.xml`);
    this.load.image(pmdKey, `${folder}/Walk-Anim.png`);
    let pending = 2;
    const done = () => {
      if (--pending > 0) return;
      this.load.off("loaderror", onError);
      if (this.registerPmd(variant)) {
        this.pmd.set(variant, true);
        attach();
      } else fallback();
    };
    this.load.once(`filecomplete-xml-${dataKey}`, done);
    this.load.once(`filecomplete-image-${pmdKey}`, done);
    this.load.start();
  }

  /**
   * Hauteur des pattes dans l'image, en fraction : les sprites laissent souvent du vide
   * sous le Pokémon, et le poser par le bas de l'image le ferait flotter au-dessus de
   * son ombre. Mesurée une fois par image, sur la première vue de face.
   */
  private feetCache = new Map<string, number>();
  private feetOrigin(key: string, frameName?: string): number {
    const cacheKey = `${key}:${frameName ?? ""}`;
    const known = this.feetCache.get(cacheKey);
    if (known !== undefined) return known;
    const frame = this.textures.getFrame(key, frameName);
    let origin = 1;
    if (frame) {
      outer: for (let y = frame.height - 1; y >= 0; y--) {
        for (let x = 0; x < frame.width; x++) {
          if ((this.textures.getPixelAlpha(x, y, key, frameName) ?? 0) > 0) {
            origin = (y + 1) / frame.height;
            break outer;
          }
        }
      }
    }
    this.feetCache.set(cacheKey, origin);
    return origin;
  }

  private loadStatic(id: number, shiny: boolean, done: () => void) {
    const key = `static-${id}${shiny ? "-shiny" : ""}`;
    if (this.textures.exists(key)) return done();
    this.load.image(key, shiny ? shinySpriteUrl(id) : spriteUrl(id));
    this.load.once(`filecomplete-image-${key}`, done);
    this.load.start();
  }

  /** Découpe le Walk-Anim (8 rangées de directions) et crée une animation par direction. */
  private registerPmd(variant: string): boolean {
    const key = `pmd-${variant}`;
    const data = this.cache.xml.get(`pmd-data-${variant}`) as Document | undefined;
    const walk = [...(data?.querySelectorAll("Anim") ?? [])].find(
      (anim) => anim.querySelector("Name")?.textContent === "Walk",
    );
    const width = Number(walk?.querySelector("FrameWidth")?.textContent);
    const height = Number(walk?.querySelector("FrameHeight")?.textContent);
    if (!width || !height || !this.textures.exists(key)) return false;
    const texture = this.textures.get(key);
    const source = texture.getSourceImage();
    const frames = Math.floor(source.width / width);
    const rows = Math.min(8, Math.floor(source.height / height));
    if (frames < 1 || rows < 1) return false;
    for (let row = 0; row < 8; row++) {
      // Une feuille à une seule rangée regarde toujours dans la même direction.
      const sourceRow = row < rows ? row : 0;
      for (let col = 0; col < frames; col++) {
        texture.add(`${key}-${row}-${col}`, 0, col * width, sourceRow * height, width, height);
      }
      this.anims.create({
        key: `${key}-walk-${row}`,
        frames: Array.from({ length: frames }, (_, col) => ({
          key,
          frame: `${key}-${row}-${col}`,
        })),
        frameRate: 8,
        repeat: -1,
      });
    }
    return true;
  }

  private face(walker: Walker, direction: number, moving: boolean) {
    walker.direction = direction;
    if (!walker.animated || !(walker.body instanceof Phaser.GameObjects.Sprite)) return;
    const key = `pmd-${walker.speciesId}${walker.shiny ? "-shiny" : ""}`;
    if (moving && !walker.resting) walker.body.play(`${key}-walk-${direction}`, true);
    else {
      walker.body.stop();
      walker.body.setFrame(`${key}-${direction}-0`);
    }
  }

  private removeWalker(walker: Walker) {
    walker.tween?.stop();
    walker.container.destroy();
    this.walkers.delete(walker.uid);
  }

  /** Un Pokémon en pause s'arrête, un peu pâli, avec des « z » au-dessus. */
  private setResting(walker: Walker, resting: boolean) {
    if (walker.resting === resting) return;
    walker.resting = resting;
    walker.container.setAlpha(resting ? 0.7 : 1);
    if (resting) {
      walker.tween?.stop();
      this.face(walker, 0, false);
      walker.snore = this.add
        .text(6, -30, "z z", { ...this.textStyle("#2f4a6b"), fontSize: "9px" })
        .setResolution(4);
      walker.container.add(walker.snore);
    } else {
      walker.snore?.destroy();
      walker.snore = undefined;
      this.walk(walker, false);
    }
  }

  /** Petits trajets aléatoires dans la parcelle, avec une pause entre chacun. */
  private walk(walker: Walker, immediate: boolean) {
    walker.tween?.stop();
    if (!walker.container.active || (walker.resting && !immediate)) return;
    const target = this.randomPoint(walker.zone);
    const dx = target.x - walker.container.x;
    const dy = target.y - walker.container.y;
    const distance = Math.hypot(dx, dy);
    // Angle → rangée PMD : 0 bas, 2 droite, 4 haut, 6 gauche.
    const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
    const direction = (((2 - octant) % 8) + 8) % 8;
    const delay = immediate ? 0 : Phaser.Math.Between(600, 3000);
    walker.tween = this.tweens.add({
      targets: walker.container,
      x: target.x,
      y: target.y,
      duration: Math.max(400, distance * (immediate ? 12 : 45)),
      delay,
      ease: "Linear",
      onStart: () => this.face(walker, direction, true),
      onUpdate: () => walker.container.setDepth(walker.container.y),
      onComplete: () => {
        this.face(walker, walker.direction, false);
        this.walk(walker, false);
      },
    });
  }
}
