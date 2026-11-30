import type { BuildingId, GameState } from "@pokedata/game";
import { BUILDINGS, BUILDING_IDS, slotsForLevel } from "@pokedata/game";
import Phaser from "phaser";

import { spriteUrl } from "@/features/pokedex/sprites";

/*
 * Carte du domaine. Phaser ne fait que dessiner : l'état vient de React par
 * `sync()`, et les clics remontent par les callbacks `onSelectBuilding` / `onSelectMon`.
 */

const TILE = 32;
export const MAP_COLS = 28;
export const MAP_ROWS = 18;

type Area = { x: number; y: number; w: number; h: number };

/** Emplacement de chaque bâtiment en tuiles, plus la place centrale des Pokémon libres. */
const AREAS: Record<BuildingId | "plaza", Area> = {
  orchard: { x: 1, y: 1, w: 8, h: 5 },
  spring: { x: 10, y: 1, w: 8, h: 5 },
  quarry: { x: 19, y: 1, w: 8, h: 5 },
  lab: { x: 1, y: 7, w: 8, h: 4 },
  plaza: { x: 10, y: 7, w: 8, h: 4 },
  generator: { x: 19, y: 7, w: 8, h: 4 },
  forge: { x: 1, y: 12, w: 8, h: 5 },
  spinnery: { x: 10, y: 12, w: 8, h: 5 },
};
const EXTRA_AREA: Area = { x: 19, y: 12, w: 8, h: 5 };

const STYLE: Record<BuildingId, { ground: number; edge: number; accent: number }> = {
  orchard: { ground: 0x7cb85a, edge: 0x3f7a2c, accent: 0x2f6b25 },
  spring: { ground: 0x7fb6d9, edge: 0x2f6f9c, accent: 0x3e8fcf },
  quarry: { ground: 0xb3a791, edge: 0x6f6553, accent: 0x8a8070 },
  forge: { ground: 0xc9906a, edge: 0x8a4b2a, accent: 0xe0612f },
  generator: { ground: 0xd9c46e, edge: 0x9a8320, accent: 0xf2c418 },
  spinnery: { ground: 0xa9bf7a, edge: 0x5f7a2c, accent: 0xe8e2c8 },
  lab: { ground: 0xb7a3d1, edge: 0x6b4f94, accent: 0x9a6fd6 },
};

interface MonSprite {
  uid: number;
  speciesId: number;
  area: BuildingId | "plaza";
  container: Phaser.GameObjects.Container;
  tween?: Phaser.Tweens.Tween;
  resting: boolean;
  snore?: Phaser.GameObjects.Text;
}

export interface DomainCallbacks {
  onSelectBuilding: (id: BuildingId) => void;
  onSelectMon: (uid: number) => void;
}

const rect = (area: Area) =>
  new Phaser.Geom.Rectangle(area.x * TILE, area.y * TILE, area.w * TILE, area.h * TILE);

export class DomainScene extends Phaser.Scene {
  private callbacks: DomainCallbacks;
  private mons = new Map<number, MonSprite>();
  private labels = new Map<BuildingId, Phaser.GameObjects.Text>();
  private selection?: Phaser.GameObjects.Graphics;
  private pending: GameState | null = null;
  private ready = false;

  constructor(callbacks: DomainCallbacks) {
    super("domain");
    this.callbacks = callbacks;
  }

  preload() {
    this.load.setCORS("anonymous");
  }

  create() {
    this.drawGround();
    for (const id of BUILDING_IDS) this.drawBuilding(id);
    this.drawPlaza();
    this.selection = this.add.graphics().setDepth(5);
    this.fitCamera();
    this.scale.on("resize", () => this.fitCamera());
    this.ready = true;
    if (this.pending) this.sync(this.pending);
  }

  private fitCamera() {
    const camera = this.cameras.main;
    const zoom = Math.min(camera.width / (MAP_COLS * TILE), camera.height / (MAP_ROWS * TILE));
    camera.setZoom(zoom);
    camera.centerOn((MAP_COLS * TILE) / 2, (MAP_ROWS * TILE) / 2);
  }

  private drawGround() {
    const g = this.add.graphics();
    for (let y = 0; y < MAP_ROWS; y++) {
      for (let x = 0; x < MAP_COLS; x++) {
        g.fillStyle((x + y) % 2 === 0 ? 0x8fc46a : 0x86bc62, 1);
        g.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }
    // Touffes d'herbe, toujours au même endroit d'une partie à l'autre.
    const random = new Phaser.Math.RandomDataGenerator(["foyer"]);
    g.fillStyle(0x6fa84c, 1);
    for (let i = 0; i < 140; i++) {
      const x = random.between(0, MAP_COLS * TILE);
      const y = random.between(0, MAP_ROWS * TILE);
      g.fillTriangle(x, y, x + 3, y - 7, x + 6, y);
      g.fillTriangle(x + 4, y, x + 7, y - 5, x + 10, y);
    }
    // Chemins entre les rangées de bâtiments.
    g.fillStyle(0xd9c79b, 1);
    g.fillRect(0, 6 * TILE + 6, MAP_COLS * TILE, TILE - 12);
    g.fillRect(0, 11 * TILE + 6, MAP_COLS * TILE, TILE - 12);
    g.fillRect(9 * TILE + 6, 0, TILE - 12, MAP_ROWS * TILE);
    g.fillRect(18 * TILE + 6, 0, TILE - 12, MAP_ROWS * TILE);
  }

  private drawBuilding(id: BuildingId) {
    const area = rect(AREAS[id]);
    const style = STYLE[id];
    const g = this.add.graphics();
    g.fillStyle(style.ground, 1).fillRoundedRect(area.x, area.y, area.width, area.height, 10);
    g.lineStyle(3, style.edge, 1).strokeRoundedRect(area.x, area.y, area.width, area.height, 10);
    this.decorate(g, id, area, style.accent);

    const label = this.add
      .text(area.x + 10, area.y + 6, "", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "14px",
        fontStyle: "bold",
        color: "#ffffff",
        backgroundColor: "#00000055",
        padding: { x: 6, y: 2 },
      })
      .setDepth(4);
    this.labels.set(id, label);

    const zone = this.add.zone(area.centerX, area.centerY, area.width, area.height);
    zone.setInteractive({ useHandCursor: true });
    zone.on("pointerdown", () => this.callbacks.onSelectBuilding(id));
  }

  /** Quelques formes pour reconnaître chaque bâtiment d'un coup d'œil. */
  private decorate(
    g: Phaser.GameObjects.Graphics,
    id: BuildingId,
    area: Phaser.Geom.Rectangle,
    accent: number,
  ) {
    const right = area.right - 20;
    const bottom = area.bottom - 16;
    switch (id) {
      case "orchard":
        for (let i = 0; i < 3; i++) {
          g.fillStyle(0x7a5230, 1).fillRect(right - i * 34 - 3, bottom - 14, 6, 14);
          g.fillStyle(accent, 1).fillCircle(right - i * 34, bottom - 22, 13);
          g.fillStyle(0xd2455f, 1).fillCircle(right - i * 34 + 5, bottom - 20, 3);
        }
        break;
      case "spring":
        g.fillStyle(accent, 1).fillEllipse(right - 40, bottom - 18, 90, 34);
        g.fillStyle(0xbfe3f7, 1).fillEllipse(right - 50, bottom - 22, 30, 8);
        break;
      case "quarry":
        g.fillStyle(accent, 1).fillTriangle(
          right - 90,
          bottom,
          right - 55,
          bottom - 44,
          right - 20,
          bottom,
        );
        g.fillStyle(0x9d9483, 1).fillTriangle(
          right - 50,
          bottom,
          right - 25,
          bottom - 30,
          right,
          bottom,
        );
        break;
      case "forge":
        g.fillStyle(0x6b4a3a, 1).fillRect(right - 70, bottom - 40, 60, 40);
        g.fillStyle(accent, 1).fillTriangle(
          right - 52,
          bottom - 8,
          right - 40,
          bottom - 34,
          right - 28,
          bottom - 8,
        );
        g.fillStyle(0xf2c418, 1).fillTriangle(
          right - 46,
          bottom - 8,
          right - 40,
          bottom - 22,
          right - 34,
          bottom - 8,
        );
        break;
      case "generator":
        g.fillStyle(0x5d5a4e, 1).fillRect(right - 60, bottom - 36, 50, 36);
        g.fillStyle(accent, 1).fillTriangle(
          right - 34,
          bottom - 32,
          right - 46,
          bottom - 14,
          right - 36,
          bottom - 14,
        );
        g.fillTriangle(right - 36, bottom - 18, right - 24, bottom - 18, right - 38, bottom - 2);
        break;
      case "spinnery":
        for (let i = 0; i < 3; i++) {
          g.fillStyle(0x8a6a44, 1).fillRect(right - i * 28 - 10, bottom - 26, 20, 26);
          g.fillStyle(accent, 1).fillRect(right - i * 28 - 10, bottom - 20, 20, 12);
        }
        break;
      case "lab":
        g.fillStyle(0xf4f1fa, 1).fillRect(right - 66, bottom - 40, 56, 40);
        g.fillStyle(accent, 1).fillTriangle(
          right - 72,
          bottom - 40,
          right - 38,
          bottom - 58,
          right - 4,
          bottom - 40,
        );
        g.fillStyle(0x6b4f94, 1).fillRect(right - 44, bottom - 18, 12, 18);
        break;
    }
  }

  private drawPlaza() {
    const area = rect(AREAS.plaza);
    const g = this.add.graphics();
    g.fillStyle(0xe6d6ad, 1).fillRoundedRect(area.x, area.y, area.width, area.height, 14);
    g.lineStyle(2, 0xb8a575, 1).strokeRoundedRect(area.x, area.y, area.width, area.height, 14);
    this.add
      .text(area.centerX, area.y + 8, "Place · Pokémon libres", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "13px",
        color: "#6b5a2e",
      })
      .setOrigin(0.5, 0)
      .setDepth(4);
    // Le dernier carré : un futur bâtiment.
    const extra = rect(EXTRA_AREA);
    g.lineStyle(2, 0x5f8f45, 1).strokeRoundedRect(extra.x, extra.y, extra.width, extra.height, 10);
    this.add
      .text(extra.centerX, extra.centerY, "Terrain à bâtir", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "13px",
        color: "#3f6b2c",
      })
      .setOrigin(0.5)
      .setAlpha(0.8);
  }

  /** Met la carte à jour depuis l'état du jeu ; appelée à chaque rendu React. */
  sync(state: GameState) {
    if (!this.ready) {
      this.pending = state;
      return;
    }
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
      const area = mon.job ?? "plaza";
      const existing = this.mons.get(mon.uid);
      if (existing && existing.speciesId === mon.speciesId) {
        if (existing.area !== area) {
          existing.area = area;
          this.wander(existing, true);
        }
        this.setResting(existing, mon.resting && !!mon.job);
        continue;
      }
      if (existing) this.removeMon(existing);
      const sprite = this.addMon(mon.uid, mon.speciesId, area);
      this.setResting(sprite, mon.resting && !!mon.job);
    }
    for (const sprite of this.mons.values()) {
      if (!alive.has(sprite.uid)) this.removeMon(sprite);
    }
  }

  highlight(id: BuildingId | null) {
    this.selection?.clear();
    if (!id || !this.selection) return;
    const area = rect(AREAS[id]);
    this.selection
      .lineStyle(4, 0xffffff, 1)
      .strokeRoundedRect(area.x - 3, area.y - 3, area.width + 6, area.height + 6, 12);
  }

  private addMon(uid: number, speciesId: number, area: BuildingId | "plaza") {
    const key = `species-${speciesId}`;
    const box = rect(AREAS[area]);
    const start = this.randomPoint(box);
    const container = this.add.container(start.x, start.y).setDepth(3);
    const shadow = this.add.ellipse(0, 22, 36, 10, 0x000000, 0.25);
    container.add(shadow);
    container.setSize(56, 56).setInteractive({ useHandCursor: true });
    container.on(
      "pointerdown",
      (_pointer: unknown, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        this.callbacks.onSelectMon(uid);
      },
    );
    const sprite: MonSprite = { uid, speciesId, area, container, resting: false };
    this.mons.set(uid, sprite);

    const attach = () => {
      if (!container.active) return;
      const image = this.add.image(0, 0, key).setScale(0.9).setOrigin(0.5, 0.6);
      container.add(image);
    };
    if (this.textures.exists(key)) attach();
    else {
      this.load.image(key, spriteUrl(speciesId));
      this.load.once(`filecomplete-image-${key}`, attach);
      this.load.start();
    }
    this.wander(sprite, false);
    return sprite;
  }

  private removeMon(sprite: MonSprite) {
    sprite.tween?.stop();
    sprite.container.destroy();
    this.mons.delete(sprite.uid);
  }

  private randomPoint(box: Phaser.Geom.Rectangle) {
    // On reste à l'écart de l'étiquette en haut et du décor à droite.
    return new Phaser.Math.Vector2(
      Phaser.Math.Between(box.x + 22, box.right - 110),
      Phaser.Math.Between(box.y + 40, box.bottom - 18),
    );
  }

  /** Petits déplacements aléatoires dans la zone du Pokémon, avec une pause entre chacun. */
  /** Un Pokémon en pause s'assoit sur place, un peu pâli, avec des « z » au-dessus. */
  private setResting(sprite: MonSprite, resting: boolean) {
    if (sprite.resting === resting) return;
    sprite.resting = resting;
    sprite.container.setAlpha(resting ? 0.65 : 1);
    if (resting) {
      sprite.tween?.stop();
      sprite.snore = this.add.text(10, -34, "z z", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "13px",
        fontStyle: "bold",
        color: "#2f4a6b",
      });
      sprite.container.add(sprite.snore);
    } else {
      sprite.snore?.destroy();
      sprite.snore = undefined;
      this.wander(sprite, false);
    }
  }

  private wander(sprite: MonSprite, immediate: boolean) {
    sprite.tween?.stop();
    if (!sprite.container.active || (sprite.resting && !immediate)) return;
    const target = this.randomPoint(rect(AREAS[sprite.area]));
    const distance = Phaser.Math.Distance.Between(
      sprite.container.x,
      sprite.container.y,
      target.x,
      target.y,
    );
    sprite.tween = this.tweens.add({
      targets: sprite.container,
      x: target.x,
      y: target.y,
      duration: immediate ? 600 : Math.max(800, distance * 25),
      delay: immediate ? 0 : Phaser.Math.Between(400, 2600),
      ease: "Sine.easeInOut",
      onComplete: () => this.wander(sprite, false),
    });
  }
}
