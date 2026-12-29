import {
  FOOTPRINTS,
  LEISURE_RANGE,
  IRRIGATION_RANGE,
  nearbyWaterworks,
  gardenStatus,
  PLOTS_X,
  PLOTS_Y,
  PLOT_H,
  PLOT_W,
  RESOURCE_IDS,
  STRUCTURES,
  SYNERGIES,
  SYNERGY_RANGE,
  WORLD_H,
  WORLD_W,
  canBuyPlot,
  canPave,
  demolishProblem,
  gapBetween,
  isStructure,
  placedById,
  placementProblem,
  plotAt,
  servedBuildings,
  weatherAt,
  type BuildingKind,
  type ColonyPlan,
  type Dex,
  type GameState,
  type Placed,
} from "@pokedata/game";
import * as Phaser from "phaser";

import { foyerAsset } from "../assets";
import { SPRITES, propPath } from "./art";
import { Buildings, createGhost } from "./buildings";
import { createGlyphs } from "./glyphs";
import { Terrain } from "./terrain";
import { DEPTH, TILE, WORLD_PX_H, WORLD_PX_W, px, seeded } from "./units";
import { Walkers } from "./walkers";
import type { WeatherScene } from "./weather-scene";

/*
 * Le domaine, dessiné avec les objets de Pokémon Pokopia. L'état vient de React par
 * `sync()` ; les gestes remontent par les callbacks. La caméra se déplace au glisser et
 * zoome à la molette ou au pincement. Un outil à la fois décide de ce que fait un clic.
 */

export type Tool =
  | { id: "explore" }
  | { id: "move" }
  | { id: "place"; kind: BuildingKind }
  | { id: "path"; mode: "draw" | "erase" }
  | { id: "land" }
  | { id: "demolish" };

export interface DomainView {
  state: GameState;
  dex: Dex;
  plan: ColonyPlan;
}

export interface DomainCallbacks {
  onSelectBuilding: (id: string | null) => void;
  onSelectMon: (uid: number) => void;
  onMoveBuilding: (id: string, x: number, y: number) => void;
  onPlaceBuilding: (kind: BuildingKind, x: number, y: number) => void;
  onBuyPlot: (index: number) => void;
  onEditPaths: (tiles: { x: number; y: number }[], mode: "draw" | "erase") => void;
  onDemolish: (id: string) => void;
}

const FREE = 0x3fbf5f;
const REFUSED = 0xd94c4c;
const HELPED = 0x6bd18a;
const MAX_ZOOM = 2.2;
/** Un « +4 » par bâtiment toutes les douze secondes. */
const GAIN_EVERY = 12;

interface LockedPlot {
  objects: Phaser.GameObjects.Image[];
  label: Phaser.GameObjects.Text;
}

/** Portée d'une construction, en tuiles : son décor, son loisir ou ses synergies. */
function rangeOf(kind: BuildingKind): number | null {
  if (kind === "garden" || kind === "cistern") return IRRIGATION_RANGE;
  if (isStructure(kind)) {
    const { beauty, category } = STRUCTURES[kind];
    return beauty?.range ?? (category === "leisure" ? LEISURE_RANGE : null);
  }
  return SYNERGIES.some(({ source, target }) => source === kind || target === kind)
    ? SYNERGY_RANGE
    : null;
}

/** Ce bâtiment profite-t-il d'une construction de ce type à portée ? */
function benefits(kind: BuildingKind, other: BuildingKind): boolean {
  if (kind === "garden") return other === "cistern";
  if (kind === "cistern") return other === "garden";
  if (isStructure(kind)) {
    if (isStructure(other)) return STRUCTURES[other].category === "home";
    return true;
  }
  return SYNERGIES.some(
    ({ source, target }) =>
      (source === kind && target === other) || (source === other && target === kind),
  );
}

export class DomainScene extends Phaser.Scene {
  private callbacks: DomainCallbacks;
  private density: number;
  private view: DomainView | null = null;
  private tool: Tool = { id: "explore" };
  private terrain!: Terrain;
  private buildings!: Buildings;
  private walkers!: Walkers;
  private locked = new Map<number, LockedPlot>();
  private selection!: Phaser.GameObjects.Graphics;
  private guide!: Phaser.GameObjects.Graphics;
  private grid!: Phaser.GameObjects.Graphics;
  private night!: Phaser.GameObjects.Rectangle;
  private ghost: ReturnType<typeof createGhost> = [];
  private selected: string | null = null;
  private irrigating = false;

  private beforeGardens: { x: number; y: number; zoom: number } | null = null;
  private ready = false;
  private framed = false;
  /** Le joueur a déplacé ou zoomé la vue : on ne la recadre plus de soi-même. */
  private userMoved = false;
  /** Bas de la vue caché par la palette de construction, en pixels du canvas. */
  private covered = 0;
  /** Vue quittée pour regarder les parcelles à vendre. */
  private beforeSurvey: { x: number; y: number; zoom: number } | null = null;
  /** Geste en cours : point de départ, pour distinguer un clic d'un glisser. */
  private press: { x: number; y: number; moved: boolean } | null = null;
  private pinch: number | null = null;
  private dragging: { id: string; dx: number; dy: number; x: number; y: number } | null = null;
  private stroke: { x: number; y: number }[] | null = null;
  private nextGains = GAIN_EVERY;

  constructor(callbacks: DomainCallbacks, density: number) {
    super("domain");
    this.callbacks = callbacks;
    this.density = density;
  }

  preload() {
    this.load.setCORS("anonymous");
    for (const name of ["grass", "wild", "sand", "paving"]) {
      this.load.image(`ground-${name}`, foyerAsset(`ground/${name}.webp`));
    }
    for (const name of SPRITES) this.load.image(`decor-${name}`, foyerAsset(propPath(name)));
    for (const id of RESOURCE_IDS) this.load.image(`res-${id}`, foyerAsset(`icons/${id}.webp`));
  }

  create() {
    createGlyphs(this);
    this.terrain = new Terrain(this);
    this.buildings = new Buildings(this, this.density);
    this.walkers = new Walkers(this);
    this.selection = this.add.graphics().setDepth(DEPTH.selection);
    this.grid = this.add.graphics().setDepth(DEPTH.selection).setVisible(false);
    this.guide = this.add.graphics().setDepth(DEPTH.guides);
    this.night = this.add
      .rectangle(0, 0, WORLD_PX_W, WORLD_PX_H, 0x18245c, 0)
      .setOrigin(0)
      .setDepth(DEPTH.night);
    this.plantWild();
    this.cameras.main.setBounds(0, 0, WORLD_PX_W, WORLD_PX_H);
    this.input.addPointer(1);
    this.bindInput();
    // La carte prend sa taille finale après coup (mise en page, plein écran) : tant que le
    // joueur n'a pas touché à la vue, on recadre, au tour suivant, quand la caméra est à jour.
    this.scale.on("resize", () =>
      this.time.delayedCall(0, () => (this.userMoved ? this.clampZoom() : this.recenter())),
    );
    this.scene.launch("weather");
    this.ready = true;
    if (this.view) this.sync(this.view);
    this.setTool(this.tool);
  }

  // ───────────────────────────── Caméra ─────────────────────────────

  private minZoom() {
    const camera = this.cameras.main;
    // Le monde couvre toujours toute la vue : pas de bande vide au-delà du bord.
    return Math.max(camera.width / WORLD_PX_W, camera.height / WORLD_PX_H);
  }

  private maxZoom() {
    return Math.max(this.minZoom(), MAX_ZOOM * this.density);
  }

  private clampZoom() {
    const camera = this.cameras.main;
    camera.setZoom(Phaser.Math.Clamp(camera.zoom, this.minZoom(), this.maxZoom()));
  }

  /** Garde la vue du joueur pendant la visite des cultures, y compris si elles sont excentrées. */
  showIrrigation(visible: boolean) {
    if (visible === this.irrigating) return;
    this.irrigating = visible;
    if (!this.ready) return;
    const camera = this.cameras.main;
    if (
      visible &&
      this.view?.state.domain.placed.some((p) => p.kind === "garden" || p.kind === "cistern")
    ) {
      this.beforeGardens = { x: camera.midPoint.x, y: camera.midPoint.y, zoom: camera.zoom };
      this.recenter();
    } else if (this.beforeGardens) {
      const { x, y, zoom } = this.beforeGardens;
      camera.setZoom(zoom).centerOn(x, y);
      this.beforeGardens = null;
    }
    this.drawTool();
  }

  /** Cadre la caméra sur les bâtiments, avec un peu d'air autour. */
  recenter() {
    if (!this.view || !this.ready) return;
    const all = this.view.state.domain.placed;
    const gardens = this.irrigating
      ? all.filter((p) => p.kind === "garden" || p.kind === "cistern")
      : [];
    const placed = gardens.length ? gardens : all;
    const x0 = px(Math.min(...placed.map((entry) => entry.x)) - 2.5);
    const y0 = px(Math.min(...placed.map((entry) => entry.y)) - 4);
    const x1 = px(Math.max(...placed.map(({ kind, x }) => x + FOOTPRINTS[kind].w)) + 2.5);
    const y1 = px(Math.max(...placed.map(({ kind, y }) => y + FOOTPRINTS[kind].h)) + 3);
    const camera = this.cameras.main;
    // Sur un petit écran, tout montrer rendrait tout illisible : on garde une taille de tuile.
    const readable = (20 * this.density) / TILE;
    camera.setZoom(
      Phaser.Math.Clamp(
        Math.max(readable, Math.min(camera.width / (x1 - x0), camera.height / (y1 - y0))),
        this.minZoom(),
        gardens.length ? Math.min(this.maxZoom(), this.density) : this.maxZoom(),
      ),
    );
    camera.centerOn((x0 + x1) / 2, (y0 + y1) / 2 + this.covered / 2 / camera.zoom);
  }

  /** La palette s'ouvre ou se ferme : la vue glisse pour garder le même endroit sous les yeux. */
  cover(height: number) {
    const covered = height * this.density;
    if (covered === this.covered) return;
    const camera = this.cameras?.main;
    const shift = covered - this.covered;
    this.covered = covered;
    if (!this.ready || !camera) return;
    camera.pan(
      camera.midPoint.x,
      camera.midPoint.y + shift / 2 / camera.zoom,
      220,
      "Sine.easeInOut",
      true,
    );
  }

  zoomBy(factor: number) {
    if (!this.ready) return;
    this.userMoved = true;
    const camera = this.cameras.main;
    camera.setZoom(Phaser.Math.Clamp(camera.zoom * factor, this.minZoom(), this.maxZoom()));
  }

  /** Pour acheter du terrain, on prend de la hauteur ; ensuite, on retrouve sa vue. */
  private surveyLand(survey: boolean) {
    const camera = this.cameras.main;
    if (survey && !this.beforeSurvey) {
      const { x, y } = camera.midPoint;
      this.beforeSurvey = { x, y, zoom: camera.zoom };
      const zoom = this.minZoom();
      camera.zoomTo(zoom, 260, "Sine.easeInOut", true);
      camera.pan(
        WORLD_PX_W / 2,
        WORLD_PX_H / 2 + this.covered / 2 / zoom,
        260,
        "Sine.easeInOut",
        true,
      );
    } else if (!survey && this.beforeSurvey) {
      const { x, y, zoom } = this.beforeSurvey;
      this.beforeSurvey = null;
      camera.zoomTo(zoom, 260, "Sine.easeInOut", true);
      camera.pan(x, y, 260, "Sine.easeInOut", true);
    }
  }

  /** Amène un bâtiment au centre de la vue. */
  reveal(id: string) {
    const placed = this.view && placedById(this.view.state, id);
    if (!placed || !this.ready) return;
    const { w, h } = FOOTPRINTS[placed.kind];
    this.userMoved = true;
    const camera = this.cameras.main;
    camera.pan(
      px(placed.x + w / 2),
      px(placed.y + h / 2) + this.covered / 2 / camera.zoom,
      350,
      "Sine.easeInOut",
    );
  }

  cheer(uid: number) {
    this.walkers?.cheer(uid);
  }

  // ───────────────────────────── Gestes ─────────────────────────────

  private tileUnder(pointer: Phaser.Input.Pointer) {
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return { x: world.x / TILE, y: world.y / TILE };
  }

  private bindInput() {
    const camera = this.cameras.main;
    this.input.on(
      "pointerdown",
      (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        this.press = { x: pointer.x, y: pointer.y, moved: false };
        if (pointer.button !== 0 || this.input.pointer2?.isDown) return;
        const at = this.tileUnder(pointer);
        if (this.tool.id === "path") {
          this.stroke = [];
          this.extendStroke(at);
        } else if (this.tool.id === "move") {
          const id = over[0]?.getData("building") as string | undefined;
          const placed = id && this.view ? placedById(this.view.state, id) : undefined;
          if (placed) {
            this.dragging = {
              id: placed.id,
              dx: at.x - placed.x,
              dy: at.y - placed.y,
              x: placed.x,
              y: placed.y,
            };
          }
        }
      },
    );
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => this.onMove(pointer, camera));
    this.input.on(
      "pointerup",
      (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        const click = !!this.press && !this.press.moved;
        this.press = null;
        this.pinch = null;
        if (this.stroke) this.endStroke();
        else if (this.dragging) this.endDrag();
        else if (click) this.onClick(this.tileUnder(pointer), over);
      },
    );
    this.input.on("gameobjectover", (_pointer: unknown, target: Phaser.GameObjects.GameObject) => {
      const id = target.getData("building") as string | undefined;
      if (id) this.buildings.focus = id;
      if (this.tool.id === "demolish") this.drawTool();
    });
    this.input.on("gameobjectout", () => {
      this.buildings.focus = this.selected;
      if (this.tool.id === "demolish") this.drawTool();
    });
    this.input.on(
      "wheel",
      (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
        // Zoom autour du curseur : le point visé reste sous la souris.
        const before = camera.getWorldPoint(pointer.x, pointer.y);
        const { x, y } = before;
        this.zoomBy(dy > 0 ? 0.9 : 1.1);
        camera.preRender();
        const after = camera.getWorldPoint(pointer.x, pointer.y);
        camera.scrollX += x - after.x;
        camera.scrollY += y - after.y;
      },
    );
  }

  private onMove(pointer: Phaser.Input.Pointer, camera: Phaser.Cameras.Scene2D.Camera) {
    const at = this.tileUnder(pointer);
    if (this.tool.id === "place") this.moveGhost(at);
    const [a, b] = [this.input.pointer1, this.input.pointer2];
    if (a?.isDown && b?.isDown) {
      // Deux doigts : on pince pour zoomer, et le trait en cours s'abandonne.
      this.stroke = null;
      const distance = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
      if (this.pinch) this.zoomBy(distance / this.pinch);
      this.pinch = distance;
      if (this.press) this.press.moved = true;
      return;
    }
    this.pinch = null;
    if (!pointer.isDown || !this.press) return;
    const travel = Phaser.Math.Distance.Between(pointer.x, pointer.y, this.press.x, this.press.y);
    if (travel > 6 * this.density) this.press.moved = true;
    if (this.stroke) return this.extendStroke(at);
    if (this.dragging) return this.drag(at);
    if (!this.press.moved) return;
    this.userMoved = true;
    camera.scrollX -= (pointer.x - pointer.prevPosition.x) / camera.zoom;
    camera.scrollY -= (pointer.y - pointer.prevPosition.y) / camera.zoom;
  }

  private onClick(at: { x: number; y: number }, over: Phaser.GameObjects.GameObject[]) {
    const state = this.view?.state;
    if (!state) return;
    const { tool } = this;
    if (tool.id === "place") {
      const { x, y } = this.snap(tool.kind, at);
      this.moveGhost(at);
      if (!placementProblem(state, tool.kind, x, y)) {
        this.callbacks.onPlaceBuilding(tool.kind, x, y);
      }
      return;
    }
    const target = over[0];
    const building = target?.getData("building") as string | undefined;
    const mon = target?.getData("uid") as number | undefined;
    if (tool.id === "demolish") {
      if (building) this.callbacks.onDemolish(building);
      return;
    }
    if (tool.id === "land") {
      const plot = plotAt(Math.floor(at.x), Math.floor(at.y));
      if (this.locked.has(plot)) this.callbacks.onBuyPlot(plot);
      return;
    }
    if (mon !== undefined && tool.id === "explore") this.callbacks.onSelectMon(mon);
    else this.callbacks.onSelectBuilding(building ?? null);
  }

  // ───────────────────────────── Outils ─────────────────────────────

  setTool(tool: Tool) {
    this.tool = tool;
    this.stroke = null;
    this.dragging = null;
    if (!this.ready) return;
    this.clearGhost();
    this.grid.setVisible(tool.id !== "explore");
    this.surveyLand(tool.id === "land");
    if (tool.id === "place") {
      this.ghost = createGhost(this, tool.kind);
      for (const { image, shadow } of this.ghost) {
        image.setAlpha(0.7);
        shadow.setAlpha(0.5);
      }
      const camera = this.cameras.main;
      this.moveGhost(
        this.input.activePointer.x > 0
          ? this.tileUnder(this.input.activePointer)
          : { x: camera.midPoint.x / TILE, y: camera.midPoint.y / TILE },
      );
    } else this.drawTool();
    if (this.view) this.refreshPlots(this.view.state);
  }

  private clearGhost() {
    for (const { image, shadow } of this.ghost) {
      image.destroy();
      shadow.destroy();
    }
    this.ghost = [];
    this.guide.clear();
  }

  private snap(kind: BuildingKind, at: { x: number; y: number }) {
    const { w, h } = FOOTPRINTS[kind];
    return { x: Math.round(at.x - w / 2), y: Math.round(at.y - h / 2) };
  }

  private moveGhost(at: { x: number; y: number }) {
    if (this.tool.id !== "place") return;
    const { x, y } = this.snap(this.tool.kind, at);
    for (const { image, shadow, dx, dy } of this.ghost) {
      image.setPosition(px(x) + dx, px(y) + dy).setDepth(DEPTH.ghost + dy / 100);
      shadow.setPosition(px(x) + dx, px(y) + dy - 3);
    }
    this.guide.clear();
    this.drawFootprint(this.tool.kind, x, y);
  }

  /** Emprise en vert ou en rouge, portée, et contour de ceux qui en profiteraient. */
  private drawFootprint(kind: BuildingKind, x: number, y: number, ignore?: string) {
    const state = this.view?.state;
    if (!state) return;
    const { w, h } = FOOTPRINTS[kind];
    const range = rangeOf(kind);
    if (range !== null) this.drawRange({ id: ignore ?? "", kind, x, y }, range);
    const tone = placementProblem(state, kind, x, y, ignore) ? REFUSED : FREE;
    this.guide
      .fillStyle(tone, 0.22)
      .fillRoundedRect(px(x), px(y), px(w), px(h), 10)
      .lineStyle(3, tone, 1)
      .strokeRoundedRect(px(x), px(y), px(w), px(h), 10);
  }

  private drawRange(source: Placed, range: number) {
    const { w, h } = FOOTPRINTS[source.kind];
    this.guide
      .fillStyle(0xffffff, 0.08)
      .fillRoundedRect(
        px(source.x - range),
        px(source.y - range),
        px(w + range * 2),
        px(h + range * 2),
        28,
      )
      .lineStyle(2, 0xffffff, 0.6)
      .strokeRoundedRect(
        px(source.x - range),
        px(source.y - range),
        px(w + range * 2),
        px(h + range * 2),
        28,
      );
    for (const other of this.view?.state.domain.placed ?? []) {
      if (other.id === source.id || !benefits(source.kind, other.kind)) continue;
      if (gapBetween(source, other) <= range) this.outline(other, HELPED, 0.95);
    }
  }

  private outline(placed: Placed, colour: number, alpha: number) {
    const { w, h } = FOOTPRINTS[placed.kind];
    this.guide
      .lineStyle(4, colour, alpha)
      .strokeRoundedRect(px(placed.x) - 2, px(placed.y) - 2, px(w) + 4, px(h) + 4, 12);
  }

  /** Repères permanents de l'outil en cours. */
  private drawTool() {
    const state = this.view?.state;
    if (!state || this.tool.id === "place" || this.dragging) return;
    this.guide.clear();
    if (this.tool.id === "path") {
      const served = servedBuildings(state);
      for (const placed of state.domain.placed) {
        if (served.has(placed.id) && !isStructure(placed.kind)) this.outline(placed, HELPED, 0.95);
      }
      if (this.stroke) {
        this.guide.fillStyle(this.tool.mode === "draw" ? 0xf2dca8 : REFUSED, 0.75);
        for (const { x, y } of this.stroke) {
          this.guide.fillRoundedRect(px(x) + 5, px(y) + 5, TILE - 10, TILE - 10, 10);
        }
      }
    } else if (this.tool.id === "demolish") {
      const id = this.buildings.focus;
      const placed = id ? placedById(state, id) : undefined;
      if (placed && !demolishProblem(state, placed.id)) this.outline(placed, REFUSED, 1);
    } else if (this.tool.id === "land") {
      for (const index of this.locked.keys()) {
        if (!canBuyPlot(state, index)) continue;
        const x = px((index % PLOTS_X) * PLOT_W) + 8;
        const y = px(Math.floor(index / PLOTS_X) * PLOT_H) + 8;
        this.guide
          .fillStyle(0xffffff, 0.12)
          .fillRoundedRect(x, y, px(PLOT_W) - 16, px(PLOT_H) - 16, 24)
          .lineStyle(3, 0xffffff, 0.85)
          .strokeRoundedRect(x, y, px(PLOT_W) - 16, px(PLOT_H) - 16, 24);
      }
    } else if (this.irrigating && !this.selected) {
      // Un trait par potager, vers la première citerne qui peut l'alimenter.
      for (const plot of state.domain.placed) {
        if (plot.kind === "cistern") this.outline(plot, 0x93eaff, 1);
        if (plot.kind !== "garden") continue;
        const status = gardenStatus(state, plot.id);
        const tank = nearbyWaterworks(state, plot).find((other) => state.cisterns[other.id]! > 0);
        const color = status === "dry" ? 0xffb76b : status === "ready" ? 0xfaff8c : 0x93eaff;
        this.outline(plot, color, 1);
        if (!tank || status !== "tank") continue;
        const x1 = px(plot.x + 2),
          y1 = px(plot.y + 1.5);
        const x2 = px(tank.x + 1),
          y2 = px(tank.y + 1);
        this.guide
          .lineStyle(7, 0x174157, 0.55)
          .lineBetween(x1, y1, x2, y2)
          .lineStyle(4, color, 1)
          .lineBetween(x1, y1, x2, y2)
          .fillStyle(0xffffff, 1)
          .fillCircle(x1, y1, 6)
          .fillCircle(x2, y2, 6);
      }
    } else if (this.selected) {
      const placed = placedById(state, this.selected);
      const range = placed ? rangeOf(placed.kind) : null;
      if (placed && range !== null) this.drawRange(placed, range);
    }
  }

  private extendStroke(at: { x: number; y: number }) {
    const state = this.view?.state;
    if (!this.stroke || !state || this.tool.id !== "path") return;
    const target = { x: Math.floor(at.x), y: Math.floor(at.y) };
    const last = this.stroke.at(-1) ?? target;
    // Un geste rapide saute des tuiles : on les relie, en équerre pour que le chemin se suive.
    const cursor = { ...last };
    const mode = this.tool.mode;
    const add = () => {
      if (this.stroke!.some((tile) => tile.x === cursor.x && tile.y === cursor.y)) return;
      if (mode === "draw" && !canPave(state, cursor.x, cursor.y)) return;
      this.stroke!.push({ ...cursor });
    };
    add();
    for (let guard = 0; guard < WORLD_W + WORLD_H; guard++) {
      if (cursor.x !== target.x) cursor.x += Math.sign(target.x - cursor.x);
      else if (cursor.y !== target.y) cursor.y += Math.sign(target.y - cursor.y);
      else break;
      add();
    }
    this.drawTool();
  }

  private endStroke() {
    const tiles = this.stroke ?? [];
    this.stroke = null;
    if (this.tool.id === "path" && tiles.length > 0) {
      this.callbacks.onEditPaths(tiles, this.tool.mode);
    }
    this.drawTool();
  }

  private drag(at: { x: number; y: number }) {
    const { dragging } = this;
    const entry = dragging && this.buildings.drawn.get(dragging.id);
    if (!dragging || !entry || !this.press?.moved) return;
    dragging.x = Math.round(at.x - dragging.dx);
    dragging.y = Math.round(at.y - dragging.dy);
    this.buildings.setAlpha(entry, 0.75);
    this.buildings.position(entry, dragging.x, dragging.y);
    this.guide.clear();
    this.drawFootprint(entry.placed.kind, dragging.x, dragging.y, dragging.id);
  }

  private endDrag() {
    const { dragging } = this;
    this.dragging = null;
    this.guide.clear();
    const entry = dragging && this.buildings.drawn.get(dragging.id);
    if (!dragging || !entry || !this.view) return;
    this.buildings.setAlpha(entry, 1);
    const { id, kind, x, y } = entry.placed;
    // Emplacement refusé : le bâtiment revient d'où il vient.
    this.buildings.position(entry, x, y);
    if (dragging.x === x && dragging.y === y) this.callbacks.onSelectBuilding(id);
    else if (!placementProblem(this.view.state, kind, dragging.x, dragging.y, id)) {
      this.callbacks.onMoveBuilding(id, dragging.x, dragging.y);
    }
  }

  // ───────────────────────────── Parcelles ─────────────────────────────

  /** Couvre chaque parcelle à vendre d'arbres et d'herbes, avec un panneau au milieu. */
  private plantWild() {
    for (let index = 0; index < PLOTS_X * PLOTS_Y; index++) {
      const x0 = (index % PLOTS_X) * PLOT_W;
      const y0 = Math.floor(index / PLOTS_X) * PLOT_H;
      const random = seeded(index * 131 + 17);
      const objects: Phaser.GameObjects.Image[] = [];
      const plant = (sprite: string, x: number, y: number, w: number) => {
        const image = this.add
          .image(px(x), px(y), `decor-${sprite}`)
          .setOrigin(0.5, 1)
          .setDepth(DEPTH.sprites + px(y));
        image.setScale(px(w) / image.width).setFlipX(random() < 0.5);
        objects.push(image);
      };
      for (let count = 0; count < 24; count++) {
        const x = x0 + 0.8 + random() * (PLOT_W - 1.6);
        const y = y0 + 1.6 + random() * (PLOT_H - 1.9);
        // Le milieu reste dégagé, pour le panneau et son étiquette.
        if (Math.abs(x - x0 - PLOT_W / 2) < 2.6 && Math.abs(y - y0 - PLOT_H / 2) < 1.8) continue;
        const roll = random();
        if (roll < 0.42) plant("pointy-tree", x, y, 1.7 + random() * 0.7);
        else if (roll < 0.74) plant("tall-grass", x, y, 0.9 + random() * 0.3);
        else if (roll < 0.86) plant("yellow-tall-grass", x, y, 0.9);
        else if (roll < 0.94) plant("stone", x, y, 0.7 + random() * 0.5);
        else plant("wildflowers", x, y, 0.8);
      }
      plant("signpost", x0 + PLOT_W / 2, y0 + PLOT_H / 2 + 0.6, 0.8);
      const label = this.add
        .text(px(x0 + PLOT_W / 2), px(y0 + PLOT_H / 2 + 0.9), "", {
          fontFamily: "Figtree, system-ui, sans-serif",
          fontSize: `${13 * this.density}px`,
          fontStyle: "600",
          color: "#ffffff",
          backgroundColor: "#1f2a24d9",
          padding: { x: 10 * this.density, y: 6 * this.density },
          align: "center",
        })
        .setOrigin(0.5, 0)
        .setDepth(DEPTH.labels)
        .setVisible(false);
      this.locked.set(index, { objects, label });
    }
  }

  private refreshPlots(state: GameState) {
    for (const [index, plot] of this.locked) {
      if (state.domain.plots.includes(index)) {
        for (const object of plot.objects) object.destroy();
        plot.label.destroy();
        this.locked.delete(index);
        continue;
      }
      const buyable = canBuyPlot(state, index);
      plot.label.setVisible(this.tool.id === "land").setText(buyable ? "À vendre" : "Trop loin");
      plot.label.setAlpha(buyable ? 1 : 0.7);
    }
  }

  private drawGrid(state: GameState) {
    this.grid.clear().lineStyle(1, 0xffffff, 0.2);
    for (const plot of state.domain.plots) {
      const x0 = (plot % PLOTS_X) * PLOT_W;
      const y0 = Math.floor(plot / PLOTS_X) * PLOT_H;
      for (let x = 0; x <= PLOT_W; x++) {
        this.grid.lineBetween(px(x0 + x), px(y0), px(x0 + x), px(y0 + PLOT_H));
      }
      for (let y = 0; y <= PLOT_H; y++) {
        this.grid.lineBetween(px(x0), px(y0 + y), px(x0 + PLOT_W), px(y0 + y));
      }
    }
  }

  // ───────────────────────────── Mise à jour ─────────────────────────────

  /** Met la carte à jour depuis l'état du jeu ; appelée à chaque rendu React. */
  sync(view: DomainView) {
    const before = this.view?.state;
    this.view = view;
    if (!this.ready) return;
    const { state, dex, plan } = view;
    this.terrain.update(state);
    this.buildings.sync(state, plan, this.dragging?.id ?? null);
    this.walkers.sync(state, dex, plan);
    if (before?.domain.plots.length !== state.domain.plots.length || !this.framed) {
      this.drawGrid(state);
    }
    this.refreshPlots(state);
    this.setNight(state.lastTick);
    const weather = this.scene.get("weather") as WeatherScene | null;
    weather?.setWeather(weatherAt(state.lastTick).id);
    this.highlight(this.selected);
    if (!this.framed) {
      this.framed = true;
      this.recenter();
    }
  }

  /** La nuit tombe et se lève en une heure, autour de 19 h et de 7 h. */
  private setNight(time: number) {
    const date = new Date(time);
    const hour = date.getHours() + date.getMinutes() / 60;
    const nightness =
      hour >= 12 ? Phaser.Math.Clamp(hour - 18.5, 0, 1) : Phaser.Math.Clamp(7.5 - hour, 0, 1);
    this.night.setFillStyle(0x18245c, nightness * 0.46);
    this.buildings.setNight(nightness);
  }

  highlight(id: string | null) {
    const changed = this.selected !== id;
    this.selected = id;
    if (!this.ready) return;
    if (changed) this.buildings.focus = id;
    this.selection.clear();
    const entry = id ? this.buildings.drawn.get(id) : undefined;
    if (entry) {
      const { w, h } = FOOTPRINTS[entry.placed.kind];
      const x = px(entry.placed.x) - 5;
      const y = px(entry.placed.y) - 5;
      this.selection
        .fillStyle(0xffffff, 0.16)
        .fillRoundedRect(x, y, px(w) + 10, px(h) + 10, 16)
        .lineStyle(4, 0xffffff, 1)
        .strokeRoundedRect(x, y, px(w) + 10, px(h) + 10, 16);
    }
    if (changed || this.tool.id !== "place") this.drawTool();
  }

  override update(time: number, delta: number) {
    const camera = this.cameras.main;
    this.walkers.update(time, delta);
    this.buildings.layoutLabels(camera, this.irrigating);
    for (const { label } of this.locked.values()) label.setScale(1 / camera.zoom);
    this.nextGains -= delta / 1000;
    if (this.nextGains <= 0 && this.view) {
      this.nextGains = GAIN_EVERY;
      this.buildings.showGains(this.view.state, this.view.dex, GAIN_EVERY);
    }
  }
}
