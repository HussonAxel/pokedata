import type { BuildingKind, GameState, Placed } from "@pokedata/game";
import {
  BUILDINGS,
  FOOTPRINTS,
  PLOTS_X,
  PLOTS_Y,
  PLOT_H,
  PLOT_W,
  RESOURCES,
  WORLD_H,
  WORLD_W,
  canBuyPlot,
  isDay,
  isRoad,
  levelOf,
  placementProblem,
  plotCost,
  plotIndex,
  productionKind,
  slotsForLevel,
  type ResourceId,
} from "@pokedata/game";
import * as Phaser from "phaser";

import { shinySpriteUrl, spriteUrl } from "@/features/pokedex/sprites";

/*
 * Le domaine libre, en metatiles 16×16 de Pokémon Émeraude (scripts/foyer-assets.py).
 * Phaser dessine le terrain, les bâtiments placés et les Pokémon ; l'état vient de React
 * par `sync()`, et les gestes remontent par les callbacks (sélection, déplacement,
 * construction, achat de parcelle). La caméra se déplace au glisser et zoome à la
 * molette ou au pincement.
 *
 * Les Pokémon marchent avec les sprites de PMD SpriteCollab (8 directions) ; une
 * espèce absente de la collection retombe sur son sprite fixe.
 */

const TILE = 16;
const px = (tiles: number) => tiles * TILE;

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

/** Image de chaque bâtiment ; le Verger se dessine en bosquet d'arbres. */
const BUILDING_IMAGE: Record<Exclude<BuildingKind, "orchard">, string> = {
  spring: "spring",
  quarry: "quarry",
  lab: "lab",
  generator: "generator",
  forge: "forge",
  spinnery: "spinnery",
  center: "center",
  daycare: "daycare",
};

const SPRITE_COLLAB = "https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite";
/** Rangées d'un Walk-Anim.png de PMD : bas, bas-droite, droite, haut-droite, haut, haut-gauche, gauche, bas-gauche. */

export type DomainMode = "explore" | "build";

interface Walker {
  uid: number;
  speciesId: number;
  shiny: boolean;
  /** Bâtiment autour duquel il se promène (« center » pour les Pokémon libres). */
  home: string;
  container: Phaser.GameObjects.Container;
  body?: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  animated: boolean;
  direction: number;
  tween?: Phaser.Tweens.Tween;
  resting: boolean;
  snore?: Phaser.GameObjects.Text;
}

interface Drawn {
  placed: Placed;
  container: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
  hit: Phaser.GameObjects.Zone;
}

interface LockedPlot {
  objects: Phaser.GameObjects.GameObject[];
  overlay: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
}

export interface DomainCallbacks {
  onSelectBuilding: (id: string) => void;
  onSelectMon: (uid: number) => void;
  onMoveBuilding: (id: string, x: number, y: number) => void;
  onPlaceBuilding: (kind: BuildingKind, x: number, y: number) => void;
  onBuyPlot: (index: number) => void;
}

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

const describeCost = (cost: Partial<Record<ResourceId, number>>) =>
  Object.entries(cost)
    .map(([id, quantity]) => `${quantity} ${RESOURCES[id as ResourceId].name.toLowerCase()}`)
    .join(", ");

export class DomainScene extends Phaser.Scene {
  private callbacks: DomainCallbacks;
  private state: GameState | null = null;
  private mode: DomainMode = "explore";
  private placing: BuildingKind | null = null;
  private ghost?: Phaser.GameObjects.Container;
  private guide?: Phaser.GameObjects.Graphics;
  private walkers = new Map<number, Walker>();
  private drawn = new Map<string, Drawn>();
  private locked = new Map<number, LockedPlot>();
  private selection?: Phaser.GameObjects.Graphics;
  private selected: string | null = null;
  private night?: Phaser.GameObjects.Rectangle;
  /** Espèces dont le sprite PMD est chargé (true), manquant (false) ou en cours (absent). */
  private pmd = new Map<string, boolean>();
  private pending: GameState | null = null;
  private ready = false;
  private framed = false;
  /** Geste en cours : point de départ, pour distinguer un clic d'un glisser. */
  private press: { x: number; y: number; moved: boolean } | null = null;
  private dragging: string | null = null;
  private pinch: number | null = null;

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
    this.selection = this.add.graphics().setDepth(900);
    this.guide = this.add.graphics().setDepth(960);
    this.night = this.add
      .rectangle(0, 0, px(WORLD_W), px(WORLD_H), 0x16234f, 0.38)
      .setOrigin(0)
      .setDepth(940)
      .setVisible(false);
    this.cameras.main.setBounds(0, 0, px(WORLD_W), px(WORLD_H));
    this.input.addPointer(1);
    this.bindInput();
    this.scale.on("resize", () => this.clampZoom());
    this.ready = true;
    if (this.pending) this.sync(this.pending);
  }

  // ───────────────────────────── Caméra ─────────────────────────────

  private minZoom() {
    const camera = this.cameras.main;
    return Math.min(camera.width / px(WORLD_W), camera.height / px(WORLD_H));
  }

  private clampZoom() {
    const camera = this.cameras.main;
    camera.setZoom(Phaser.Math.Clamp(camera.zoom, this.minZoom(), 4));
  }

  /** Cadre la caméra sur les parcelles possédées. */
  recenter() {
    if (!this.state) return;
    const plots = this.state.domain.plots;
    const cols = plots.map((plot) => plot % PLOTS_X);
    const rows = plots.map((plot) => Math.floor(plot / PLOTS_X));
    const x0 = px(Math.min(...cols) * PLOT_W);
    const y0 = px(Math.min(...rows) * PLOT_H);
    const x1 = px((Math.max(...cols) + 1) * PLOT_W);
    const y1 = px((Math.max(...rows) + 1) * PLOT_H);
    const camera = this.cameras.main;
    camera.setZoom(
      Phaser.Math.Clamp(
        Math.min(camera.width / (x1 - x0), camera.height / (y1 - y0)),
        this.minZoom(),
        4,
      ),
    );
    camera.centerOn((x0 + x1) / 2, (y0 + y1) / 2);
  }

  zoomBy(factor: number) {
    const camera = this.cameras.main;
    camera.setZoom(Phaser.Math.Clamp(camera.zoom * factor, this.minZoom(), 4));
  }

  private bindInput() {
    const camera = this.cameras.main;
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      this.press = { x: pointer.x, y: pointer.y, moved: false };
    });
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (this.placing) this.moveGhost(pointer);
      const [a, b] = [this.input.pointer1, this.input.pointer2];
      if (a?.isDown && b?.isDown) {
        // Deux doigts : on pince pour zoomer.
        const distance = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        if (this.pinch) this.zoomBy(distance / this.pinch);
        this.pinch = distance;
        if (this.press) this.press.moved = true;
        return;
      }
      this.pinch = null;
      if (!pointer.isDown || !this.press || this.dragging) return;
      if (Phaser.Math.Distance.Between(pointer.x, pointer.y, this.press.x, this.press.y) > 6) {
        this.press.moved = true;
      }
      if (this.press.moved) {
        camera.scrollX -= (pointer.x - pointer.prevPosition.x) / camera.zoom;
        camera.scrollY -= (pointer.y - pointer.prevPosition.y) / camera.zoom;
      }
    });
    this.input.on(
      "pointerup",
      (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        const click = this.press && !this.press.moved;
        this.press = null;
        this.pinch = null;
        if (!click || this.dragging) return;
        const world = pointer.positionToCamera(camera) as Phaser.Math.Vector2;
        const tx = Math.floor(world.x / TILE);
        const ty = Math.floor(world.y / TILE);
        if (this.placing) {
          const { w, h } = FOOTPRINTS[this.placing];
          const x = Math.round(world.x / TILE - w / 2);
          const y = Math.round(world.y / TILE - h / 2);
          if (this.state && !placementProblem(this.state, this.placing, x, y)) {
            this.callbacks.onPlaceBuilding(this.placing, x, y);
          }
          return;
        }
        const building = [...this.drawn.values()].find((entry) => over.includes(entry.hit));
        if (building) {
          if (this.mode === "explore") this.callbacks.onSelectBuilding(building.placed.id);
          return;
        }
        if (this.mode === "build" && tx >= 0 && ty >= 0 && tx < WORLD_W && ty < WORLD_H) {
          const plot = plotIndex(Math.floor(tx / PLOT_W), Math.floor(ty / PLOT_H));
          if (this.locked.has(plot)) this.callbacks.onBuyPlot(plot);
        }
      },
    );
    this.input.on(
      "wheel",
      (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
        // Zoom autour du curseur : le point visé reste sous la souris.
        const before = pointer.positionToCamera(camera) as Phaser.Math.Vector2;
        const bx = before.x;
        const by = before.y;
        this.zoomBy(dy > 0 ? 0.9 : 1.1);
        const after = camera.getWorldPoint(pointer.x, pointer.y);
        camera.scrollX += bx - after.x;
        camera.scrollY += by - after.y;
      },
    );
  }

  // ───────────────────────────── Terrain ─────────────────────────────

  private drawGround() {
    const random = seeded(2026);
    // Le sol tient dans une seule texture : pas de jointures entre tuiles au zoom.
    const ground = this.add.renderTexture(0, 0, px(WORLD_W), px(WORLD_H)).setOrigin(0).setDepth(0);
    for (let y = 0; y < WORLD_H; y++) {
      for (let x = 0; x < WORLD_W; x++) {
        ground.drawFrame("ground", isRoad(x, y) ? GROUND.sand : GROUND.grass, px(x), px(y));
        if (!isRoad(x, y) && random() < 0.03) {
          ground.drawFrame(
            "ground",
            random() < 0.5 ? GROUND.pinkFlowers : GROUND.yellowFlowers,
            px(x),
            px(y),
          );
        }
      }
    }
    // Chaque parcelle à vendre est une prairie sauvage, voilée, avec son prix.
    for (let row = 0; row < PLOTS_Y; row++) {
      for (let col = 0; col < PLOTS_X; col++) {
        const index = plotIndex(col, row);
        const wild = this.add
          .renderTexture(px(col * PLOT_W), px(row * PLOT_H), px(PLOT_W), px(PLOT_H))
          .setOrigin(0)
          .setDepth(2);
        for (let y = 1; y < PLOT_H; y++) {
          for (let x = 1; x < PLOT_W; x++) {
            if (random() < 0.75) {
              wild.drawFrame(
                "ground",
                random() < 0.1 ? GROUND.redFlowers : GROUND.tallGrass,
                px(x),
                px(y),
              );
            }
          }
        }
        const objects: Phaser.GameObjects.GameObject[] = [wild];
        const overlay = this.add
          .rectangle(px(col * PLOT_W), px(row * PLOT_H), px(PLOT_W), px(PLOT_H), 0x1d2b1a, 0.35)
          .setOrigin(0)
          .setDepth(930);
        const label = this.add
          .text(px(col * PLOT_W + PLOT_W / 2), px(row * PLOT_H + PLOT_H / 2), "", {
            ...this.textStyle("#ffffff"),
            backgroundColor: "#1d2b1acc",
            padding: { x: 3, y: 2 },
            align: "center",
            wordWrap: { width: px(PLOT_W - 2) },
          })
          .setOrigin(0.5)
          .setResolution(4)
          .setDepth(950);
        this.locked.set(index, { objects, overlay, label });
      }
    }
  }

  private textStyle(color: string): Phaser.Types.GameObjects.Text.TextStyle {
    return { fontFamily: "system-ui, sans-serif", fontSize: "8px", fontStyle: "bold", color };
  }

  // ───────────────────────────── Bâtiments ─────────────────────────────

  private buildingVisual(kind: BuildingKind): Phaser.GameObjects.GameObject[] {
    if (kind === "orchard") {
      // Le Verger : trois rangées d'arbres en quinconce.
      const trees: Phaser.GameObjects.GameObject[] = [];
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          const tx = col * 2 + (row % 2);
          if (tx + 2 > FOOTPRINTS.orchard.w) continue;
          trees.push(this.add.image(px(tx), px(row * 2), "building-tree").setOrigin(0));
        }
      }
      return trees;
    }
    return [this.add.image(0, 0, `building-${BUILDING_IMAGE[kind]}`).setOrigin(0)];
  }

  private addBuilding(placed: Placed) {
    const { w, h } = FOOTPRINTS[placed.kind];
    const container = this.add
      .container(px(placed.x), px(placed.y), this.buildingVisual(placed.kind))
      .setDepth(px(placed.y + h));
    const label = this.add
      .text(px(placed.x), px(placed.y) - 11, "", {
        ...this.textStyle("#ffffff"),
        backgroundColor: "#1d2b1acc",
        padding: { x: 3, y: 1 },
      })
      .setResolution(4)
      .setDepth(950);
    const hit = this.add
      .zone(px(placed.x), px(placed.y), px(w), px(h))
      .setOrigin(0)
      .setInteractive({ useHandCursor: true });
    this.input.setDraggable(hit, this.mode === "build");
    hit.on("dragstart", () => {
      this.dragging = placed.id;
      container.setAlpha(0.75);
    });
    hit.on("drag", (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      const entry = this.drawn.get(placed.id);
      if (!entry) return;
      const x = Math.round(dragX / TILE);
      const y = Math.round(dragY / TILE);
      this.positionBuilding(entry, x, y);
      this.drawGuide(entry.placed.kind, x, y, entry.placed.id);
    });
    hit.on("dragend", () => {
      const entry = this.drawn.get(placed.id);
      this.dragging = null;
      this.guide?.clear();
      if (!entry) return;
      container.setAlpha(1);
      const x = Math.round(hit.x / TILE);
      const y = Math.round(hit.y / TILE);
      const problem = this.state
        ? placementProblem(this.state, entry.placed.kind, x, y, entry.placed.id)
        : "outside";
      // Emplacement refusé : le bâtiment revient d'où il vient.
      this.positionBuilding(entry, entry.placed.x, entry.placed.y);
      if (!problem && (x !== entry.placed.x || y !== entry.placed.y)) {
        this.callbacks.onMoveBuilding(entry.placed.id, x, y);
      }
    });
    this.drawn.set(placed.id, { placed: { ...placed }, container, label, hit });
  }

  private positionBuilding(entry: Drawn, x: number, y: number) {
    const { h } = FOOTPRINTS[entry.placed.kind];
    entry.container.setPosition(px(x), px(y)).setDepth(px(y + h));
    entry.label.setPosition(px(x), px(y) - 11);
    entry.hit.setPosition(px(x), px(y));
  }

  /** Contour vert (libre) ou rouge (refusé) de l'emplacement visé. */
  private drawGuide(kind: BuildingKind, x: number, y: number, ignore?: string) {
    if (!this.guide || !this.state) return;
    const { w, h } = FOOTPRINTS[kind];
    const ok = !placementProblem(this.state, kind, x, y, ignore);
    this.guide
      .clear()
      .fillStyle(ok ? 0x3fbf5f : 0xd94c4c, 0.25)
      .fillRect(px(x), px(y), px(w), px(h))
      .lineStyle(2, ok ? 0x3fbf5f : 0xd94c4c, 1)
      .strokeRect(px(x), px(y), px(w), px(h));
  }

  setMode(mode: DomainMode) {
    this.mode = mode;
    for (const entry of this.drawn.values()) this.input.setDraggable(entry.hit, mode === "build");
    if (mode === "explore") this.startPlacing(null);
    if (this.state) this.refreshPlots(this.state);
  }

  /** Suit le pointeur avec le fantôme du bâtiment à construire ; `null` l'abandonne. */
  startPlacing(kind: BuildingKind | null) {
    this.placing = kind;
    this.ghost?.destroy();
    this.ghost = undefined;
    this.guide?.clear();
    if (!kind) return;
    this.ghost = this.add.container(0, 0, this.buildingVisual(kind)).setAlpha(0.6).setDepth(955);
    this.moveGhost(this.input.activePointer);
  }

  private moveGhost(pointer: Phaser.Input.Pointer) {
    if (!this.placing || !this.ghost) return;
    const world = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    const { w, h } = FOOTPRINTS[this.placing];
    const x = Math.round(world.x / TILE - w / 2);
    const y = Math.round(world.y / TILE - h / 2);
    this.ghost.setPosition(px(x), px(y));
    this.drawGuide(this.placing, x, y);
  }

  private refreshPlots(state: GameState) {
    const cost = describeCost(plotCost(state));
    for (const [index, plot] of this.locked) {
      if (state.domain.plots.includes(index)) {
        for (const object of plot.objects) object.destroy();
        plot.overlay.destroy();
        plot.label.destroy();
        this.locked.delete(index);
        continue;
      }
      const buyable = canBuyPlot(state, index);
      plot.label
        .setText(
          this.mode === "build"
            ? buyable
              ? `Parcelle à vendre\nClique pour l'acheter : ${cost}`
              : "Parcelle à vendre\nAchète d'abord une parcelle voisine"
            : "Parcelle à vendre",
        )
        .setAlpha(this.mode === "build" ? 1 : 0.7);
      plot.overlay.setFillStyle(0x1d2b1a, this.mode === "build" && buyable ? 0.2 : 0.35);
    }
  }

  private labelFor(state: GameState, placed: Placed) {
    if (placed.kind === "center") return "Place";
    if (placed.kind === "daycare") {
      const eggs = state.daycare.eggs.length;
      return `Pension · ${state.daycare.parents.length}/2${eggs ? ` · ${eggs} œuf${eggs > 1 ? "s" : ""}` : ""}`;
    }
    const kind = productionKind(state, placed.id)!;
    const copy = placed.id.match(/-(\d+)$/)?.[1];
    const level = levelOf(state, placed.id);
    const workers = state.mons.filter((mon) => mon.job === placed.id).length;
    return `${BUILDINGS[kind].name}${copy ? ` ${copy}` : ""} · niv. ${level} · ${workers}/${slotsForLevel(level)}`;
  }

  /** Met la carte à jour depuis l'état du jeu ; appelée à chaque rendu React. */
  sync(state: GameState) {
    if (!this.ready) {
      this.pending = state;
      return;
    }
    this.state = state;
    this.night?.setVisible(!isDay(state.lastTick));
    this.refreshPlots(state);

    const seen = new Set<string>();
    for (const placed of state.domain.placed) {
      seen.add(placed.id);
      let entry = this.drawn.get(placed.id);
      if (!entry) {
        this.addBuilding(placed);
        entry = this.drawn.get(placed.id)!;
      } else if (
        this.dragging !== placed.id &&
        (entry.placed.x !== placed.x || entry.placed.y !== placed.y)
      ) {
        entry.placed = { ...placed };
        this.positionBuilding(entry, placed.x, placed.y);
        for (const walker of this.walkers.values()) {
          if (walker.home === placed.id) this.walk(walker, true);
        }
      }
      entry.label.setText(this.labelFor(state, placed));
    }
    for (const [id, entry] of this.drawn) {
      if (seen.has(id)) continue;
      entry.container.destroy();
      entry.label.destroy();
      entry.hit.destroy();
      this.drawn.delete(id);
    }
    this.highlight(this.selected);

    if (!this.framed) {
      this.framed = true;
      this.recenter();
    }

    const alive = new Set<number>();
    const away = new Set(state.run?.team.map((member) => member.uid));
    for (const mon of state.mons) {
      if (away.has(mon.uid)) continue;
      alive.add(mon.uid);
      const home = state.daycare.parents.includes(mon.uid)
        ? "daycare"
        : mon.job && this.drawn.has(mon.job)
          ? mon.job
          : "center";
      const existing = this.walkers.get(mon.uid);
      if (existing && existing.speciesId === mon.speciesId && existing.shiny === mon.shiny) {
        if (existing.home !== home) {
          existing.home = home;
          this.walk(existing, true);
        }
        this.setResting(existing, mon.resting && !!mon.job);
        continue;
      }
      if (existing) this.removeWalker(existing);
      const walker = this.addWalker(mon.uid, mon.speciesId, mon.shiny, home);
      this.setResting(walker, mon.resting && !!mon.job);
    }
    for (const walker of this.walkers.values()) {
      if (!alive.has(walker.uid)) this.removeWalker(walker);
    }
  }

  highlight(id: string | null) {
    this.selected = id;
    this.selection?.clear();
    const entry = id ? this.drawn.get(id) : undefined;
    if (!entry || !this.selection) return;
    const { w, h } = FOOTPRINTS[entry.placed.kind];
    this.selection
      .lineStyle(2, 0xffffff, 1)
      .strokeRect(px(entry.placed.x) - 2, px(entry.placed.y) - 2, px(w) + 4, px(h) + 4);
  }

  // ───────────────────────────── Pokémon ─────────────────────────────

  /** Un point au hasard devant le bâtiment (sous lui et sur sa gauche). */
  private randomPoint(home: string) {
    const entry = this.drawn.get(home) ?? this.drawn.get("center");
    if (!entry) return new Phaser.Math.Vector2(px(WORLD_W / 2), px(WORLD_H / 2));
    const { w, h } = FOOTPRINTS[entry.placed.kind];
    const x0 = px(entry.placed.x) - 36;
    const x1 = px(entry.placed.x + w);
    const y0 = px(entry.placed.y + h) + 6;
    return new Phaser.Math.Vector2(Phaser.Math.Between(x0, x1), Phaser.Math.Between(y0, y0 + 20));
  }

  private addWalker(uid: number, speciesId: number, shiny: boolean, home: string): Walker {
    const start = this.randomPoint(home);
    const container = this.add.container(start.x, start.y).setDepth(start.y);
    container.add(this.add.ellipse(0, 0, 14, 5, 0x000000, 0.25));
    container.setSize(24, 28).setInteractive({ useHandCursor: true });
    container.on(
      "pointerup",
      (_pointer: unknown, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        if (this.mode !== "explore" || this.placing) return;
        event.stopPropagation();
        this.callbacks.onSelectMon(uid);
      },
    );
    const walker: Walker = {
      uid,
      speciesId,
      shiny,
      home,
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

  /** Petits trajets aléatoires devant son bâtiment, avec une pause entre chacun. */
  private walk(walker: Walker, immediate: boolean) {
    walker.tween?.stop();
    if (!walker.container.active || (walker.resting && !immediate)) return;
    const target = this.randomPoint(walker.home);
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
