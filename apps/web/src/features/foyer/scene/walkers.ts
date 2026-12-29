import {
  FOOTPRINTS,
  comfortOf,
  isDay,
  isResident,
  type ColonyPlan,
  type Dex,
  type GameState,
  type Mon,
  type NeedId,
  type Placed,
} from "@pokedata/game";
import * as Phaser from "phaser";

import { spriteUrl, shinySpriteUrl } from "@/features/pokedex/sprites";

import { SHEET_FRAMES, SHEET_LOOP_MS, SHEET_ROWS, sheetUrl } from "../sprite-sheet";
import { BUBBLE, glyphKey } from "./glyphs";
import { costGrid, findRoute, isFree } from "./routing";
import { DEPTH, TILE, px } from "./units";

/*
 * Les habitants sur la carte. Ils vont de leur poste à leur lit et à leur loisir en suivant
 * les chemins, dorment quand ils sont épuisés, et montrent de temps en temps ce qui leur
 * manque ou leur fait plaisir. Rien de tout cela ne change la simulation.
 */

/** Vitesse de marche, en pixels du monde par seconde. */
const SPEED = 62;
const MAX_HEIGHT = px(2.8);

interface Walker {
  uid: number;
  speciesId: number;
  shiny: boolean;
  container: Phaser.GameObjects.Container;
  shadow: Phaser.GameObjects.Image;
  body?: Phaser.GameObjects.Image;
  sheet: string | null;
  height: number;
  route: { x: number; y: number }[];
  /** Secondes avant le prochain trajet. */
  wait: number;
  up: boolean;
  /** Décalage d'animation : tout le monde ne bat pas des ailes en même temps. */
  phase: number;
  job: string | null;
  home: string | null;
  leisure: string | null;
  /** Épuisé, ou couché pour la nuit : il va dormir. */
  sleepy: boolean;
  asleep: boolean;
  snore?: Phaser.GameObjects.Image;
  emote?: Phaser.GameObjects.Container;
  want: NeedId | "love" | null;
  nextEmote: number;
}

export class Walkers {
  private scene: Phaser.Scene;
  private walkers = new Map<number, Walker>();
  private grid: Float32Array | null = null;
  private gridKey = "";
  private placed = new Map<string, Placed>();
  private center: Placed | undefined;
  private still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  sync(state: GameState, dex: Dex, plan: ColonyPlan) {
    const key = [
      state.domain.plots.length,
      state.domain.paths.length,
      state.domain.paths.reduce((sum, tile) => (sum * 31 + tile) | 0, 7),
      state.domain.placed.map((entry) => `${entry.id}@${entry.x},${entry.y}`).join(),
    ].join("|");
    if (key !== this.gridKey) {
      this.gridKey = key;
      this.grid = costGrid(state);
      this.placed = new Map(state.domain.placed.map((entry) => [entry.id, entry]));
      this.center = state.domain.placed.find((entry) => entry.kind === "center");
      // Les trajets en cours peuvent traverser une nouvelle construction : on les refait.
      for (const walker of this.walkers.values()) {
        walker.route = [];
        walker.wait = Math.min(walker.wait, 0.5);
      }
    }
    const night = !isDay(state.lastTick);
    const present = new Set<number>();
    for (const mon of state.mons) {
      if (!isResident(state, mon)) continue;
      present.add(mon.uid);
      let walker = this.walkers.get(mon.uid);
      if (walker && (walker.speciesId !== mon.speciesId || walker.shiny !== mon.shiny)) {
        this.remove(walker);
        walker = undefined;
      }
      const parent = state.daycare.parents.includes(mon.uid);
      const life = {
        job: parent ? "daycare" : mon.job,
        home: plan.lodging.get(mon.uid)?.id ?? null,
        leisure: plan.leisure.get(mon.uid)?.id ?? null,
        sleepy: (mon.resting && !!mon.job) || (night && !mon.job && !parent),
      };
      if (!walker) walker = this.add(mon, life);
      const moved = walker.job !== life.job || walker.home !== life.home;
      const tired = walker.sleepy !== life.sleepy;
      Object.assign(walker, life);
      if (moved || tired) {
        this.wake(walker);
        walker.route = [];
        walker.wait = 0;
      }
      walker.want = this.wantOf(state, dex, plan, mon);
    }
    for (const walker of this.walkers.values()) {
      if (!present.has(walker.uid)) this.remove(walker);
    }
  }

  /** Ce qu'il montre au-dessus de sa tête : son plus gros manque, ou un cœur s'il est heureux. */
  private wantOf(state: GameState, dex: Dex, plan: ColonyPlan, mon: Mon): Walker["want"] {
    if (mon.mood >= 70) return "love";
    if (mon.mood >= 45) return null;
    const { needs } = comfortOf(state, dex, mon, plan);
    const worst = needs
      .filter((need) => need.id !== "setting")
      .sort((a, b) => a.value / a.max - b.value / b.max)[0];
    return worst && worst.value / worst.max < 0.7 ? worst.id : null;
  }

  /** Une tuile libre près d'un bâtiment, plutôt devant. */
  private spotNear(id: string | null): { x: number; y: number } | null {
    const target = (id && this.placed.get(id)) || this.center;
    if (!target || !this.grid) return null;
    const { w, h } = FOOTPRINTS[target.kind];
    const spots: { x: number; y: number }[] = [];
    for (let y = target.y - 1; y <= target.y + h + 1; y++) {
      for (let x = target.x - 1; x <= target.x + w; x++) {
        if (!isFree(this.grid, x, y)) continue;
        spots.push({ x, y });
        if (y >= target.y + h) spots.push({ x, y }, { x, y });
      }
    }
    return spots.length > 0 ? Phaser.Utils.Array.GetRandom(spots) : null;
  }

  /** Une tuile libre à quelques pas : une promenade sans but. */
  private strollFrom(x: number, y: number): { x: number; y: number } | null {
    if (!this.grid) return null;
    for (let attempt = 0; attempt < 12; attempt++) {
      const spot = {
        x: x + Phaser.Math.Between(-9, 9),
        y: y + Phaser.Math.Between(-6, 6),
      };
      // Une tuile de marge avec la lisière : personne ne flâne à l'ombre des bois.
      const { grid } = this;
      if (
        [-1, 0, 1].every((dx) => [-1, 0, 1].every((dy) => isFree(grid, spot.x + dx, spot.y + dy)))
      )
        return spot;
    }
    return null;
  }

  private add(mon: Mon, life: Pick<Walker, "job" | "home" | "leisure" | "sleepy">): Walker {
    const spot = this.spotNear(
      life.sleepy ? life.home : (life.job ?? life.leisure ?? life.home),
    ) ?? { x: 30, y: 20 };
    const container = this.scene.add.container(px(spot.x + 0.5), px(spot.y + 0.7));
    const shadow = this.scene.add.image(0, 0, "shadow").setDisplaySize(40, 16);
    container.add(shadow);
    const walker: Walker = {
      uid: mon.uid,
      speciesId: mon.speciesId,
      shiny: mon.shiny,
      container,
      shadow,
      sheet: null,
      height: TILE,
      route: [],
      wait: Math.random() * 4,
      up: false,
      phase: Math.random() * SHEET_LOOP_MS,
      asleep: false,
      want: null,
      nextEmote: 3 + Math.random() * 20,
      ...life,
    };
    container.setDepth(DEPTH.sprites + container.y);
    this.walkers.set(mon.uid, walker);
    this.loadSheet(walker);
    return walker;
  }

  private loadSheet(walker: Walker) {
    const variant = `${walker.speciesId}${walker.shiny ? "-shiny" : ""}`;
    const key = `mon-${variant}`;
    const fixed = `still-${variant}`;
    const attach = (texture: string, animated: boolean) => {
      if (!walker.container.active || walker.body) return;
      if (animated) this.sliceSheet(texture);
      const body = this.scene.add
        .image(0, 3, texture, animated ? "0-0" : undefined)
        .setOrigin(0.5, animated ? 1 : 0.85);
      const scale = Math.min(1.4, MAX_HEIGHT / body.height);
      body.setScale(scale).setInteractive({ useHandCursor: true }).setData("uid", walker.uid);
      walker.body = body;
      walker.sheet = animated ? texture : null;
      walker.height = body.displayHeight;
      walker.shadow.setDisplaySize(Phaser.Math.Clamp(body.displayWidth * 0.75, 30, 120), 22);
      walker.container.add(body);
      if (walker.asleep) this.sleep(walker);
    };
    const fetchImage = (name: string, url: string, done: () => void, failed?: () => void) => {
      if (this.scene.textures.exists(name)) return done();
      const { load } = this.scene;
      const event = `filecomplete-image-${name}`;
      const onError = (file: Phaser.Loader.File) => {
        if (file.key !== name) return;
        load.off(event, onDone);
        load.off("loaderror", onError);
        failed?.();
      };
      const onDone = () => {
        load.off("loaderror", onError);
        done();
      };
      load.once(event, onDone);
      load.on("loaderror", onError);
      load.image(name, url);
      load.start();
    };
    fetchImage(
      key,
      sheetUrl(walker.speciesId, walker.shiny),
      () => attach(key, true),
      // Planche introuvable : on garde le sprite fixe de PokéAPI.
      () =>
        fetchImage(
          fixed,
          walker.shiny ? shinySpriteUrl(walker.speciesId) : spriteUrl(walker.speciesId),
          () => attach(fixed, false),
        ),
    );
  }

  /** Découpe une planche en images « rangée-colonne », une seule fois. */
  private sliceSheet(key: string) {
    const texture = this.scene.textures.get(key);
    if (texture.has("0-0")) return;
    const { width, height } = texture.getSourceImage();
    const w = width / SHEET_FRAMES;
    const h = height / SHEET_ROWS;
    for (let row = 0; row < SHEET_ROWS; row++) {
      for (let column = 0; column < SHEET_FRAMES; column++) {
        texture.add(`${row}-${column}`, 0, column * w, row * h, w, h);
      }
    }
  }

  update(time: number, delta: number) {
    const seconds = Math.min(0.1, delta / 1000);
    const step = Math.floor((time % SHEET_LOOP_MS) / (SHEET_LOOP_MS / SHEET_FRAMES));
    for (const walker of this.walkers.values()) {
      if (!this.still) this.advance(walker, seconds);
      if (walker.sheet && walker.body) {
        const offset = Math.floor((walker.phase / SHEET_LOOP_MS) * SHEET_FRAMES);
        const frame = this.still || walker.asleep ? 0 : (step + offset) % SHEET_FRAMES;
        walker.body.setFrame(`${walker.up ? 1 : 0}-${frame}`, false, false);
      }
      walker.nextEmote -= seconds;
      if (walker.nextEmote <= 0) {
        walker.nextEmote = 14 + Math.random() * 26;
        if (walker.want && !walker.asleep) this.showEmote(walker, walker.want);
      }
    }
  }

  private advance(walker: Walker, seconds: number) {
    const { container } = walker;
    if (walker.route.length === 0) {
      if (walker.asleep) return;
      walker.wait -= seconds;
      if (walker.wait > 0) return;
      this.depart(walker);
      return;
    }
    const target = walker.route[0]!;
    const dx = target.x - container.x;
    const dy = target.y - container.y;
    const distance = Math.hypot(dx, dy);
    const travel = SPEED * seconds;
    if (distance <= travel) {
      container.setPosition(target.x, target.y);
      walker.route.shift();
      if (walker.route.length === 0) this.arrive(walker);
    } else {
      container.setPosition(
        container.x + (dx / distance) * travel,
        container.y + (dy / distance) * travel,
      );
      this.face(walker, dx, dy);
    }
    container.setDepth(DEPTH.sprites + container.y);
  }

  /** De face il regarde à gauche, de dos à droite : on retourne l'image dans l'autre cas. */
  private face(walker: Walker, dx: number, dy: number) {
    walker.up = dy < 0 && Math.abs(dy) > Math.abs(dx) * 0.6;
    if (Math.abs(dx) > 1) walker.body?.setFlipX(walker.up ? dx < 0 : dx > 0);
  }

  /** Choisit où aller, et y va en suivant les chemins. */
  private depart(walker: Walker) {
    if (!this.grid) return;
    const { container } = walker;
    const from = { x: Math.floor(container.x / TILE), y: Math.floor(container.y / TILE) };
    const roll = Math.random();
    // Sans poste, on flâne ; au travail, on s'éloigne peu. Épuisé, on rentre dormir.
    const strolls = !walker.sleepy && roll > (walker.job ? 0.92 : 0.6);
    const destination = walker.sleepy
      ? walker.home
      : walker.job && roll < 0.72
        ? walker.job
        : roll < (walker.job ? 0.84 : 0.4)
          ? (walker.leisure ?? walker.home)
          : walker.home;
    const spot = strolls ? this.strollFrom(from.x, from.y) : this.spotNear(destination);
    if (!spot) {
      walker.wait = 3;
      return;
    }
    walker.route = findRoute(this.grid, from, spot).map(({ x, y }) => ({
      x: px(x + 0.3 + Math.random() * 0.4),
      y: px(y + 0.45 + Math.random() * 0.4),
    }));
    if (walker.route.length === 0) this.arrive(walker);
  }

  private arrive(walker: Walker) {
    walker.up = false;
    if (walker.sleepy) {
      this.sleep(walker);
      return;
    }
    walker.wait = 2 + Math.random() * 6;
    // Un petit bond de contentement en arrivant.
    if (walker.body && walker.want === "love" && !this.still) {
      this.scene.tweens.add({ targets: walker.body, y: -9, duration: 150, yoyo: true, repeat: 1 });
    }
  }

  private sleep(walker: Walker) {
    walker.asleep = true;
    walker.up = false;
    if (!walker.body) return;
    walker.body.setAlpha(0.85);
    walker.snore ??= this.scene.add.image(0, 0, glyphKey("sleep")).setScale(0.36);
    walker.snore.setPosition(walker.body.displayWidth * 0.35, -walker.height - 4);
    walker.container.add(walker.snore);
  }

  private wake(walker: Walker) {
    walker.asleep = false;
    walker.body?.setAlpha(1);
    walker.snore?.destroy();
    walker.snore = undefined;
  }

  private showEmote(walker: Walker, want: NonNullable<Walker["want"]>) {
    if (!walker.body) return;
    walker.emote?.destroy();
    const bubble = this.scene.add.container(0, -walker.height - 12);
    if (want === "food" || want === "water") {
      bubble.add(this.scene.add.image(0, 0, BUBBLE));
      const icon = this.scene.add.image(0, 0, want === "food" ? "res-berries" : "res-water");
      bubble.add(icon.setScale(38 / Math.max(icon.width, icon.height)));
    } else {
      const glyph = want === "love" || want === "leisure" ? "heart" : "bed";
      bubble.add(this.scene.add.image(0, 0, glyphKey(glyph)));
    }
    bubble.setScale(0);
    walker.container.add(bubble);
    walker.emote = bubble;
    this.scene.tweens.chain({
      targets: bubble,
      tweens: [
        { scale: 0.5, duration: 220, ease: "Back.Out" },
        { scale: 0.5, duration: 1900 },
        { scale: 0, duration: 180 },
      ],
      onComplete: () => {
        bubble.destroy();
        if (walker.emote === bubble) walker.emote = undefined;
      },
    });
  }

  /** Un cœur, tout de suite : la réponse à une caresse. */
  cheer(uid: number) {
    const walker = this.walkers.get(uid);
    if (walker) this.showEmote(walker, "love");
  }

  positionOf(uid: number) {
    const walker = this.walkers.get(uid);
    return walker ? { x: walker.container.x, y: walker.container.y } : null;
  }

  private remove(walker: Walker) {
    this.scene.tweens.killTweensOf(walker.body ? [walker.body] : []);
    walker.emote?.destroy();
    walker.container.destroy();
    this.walkers.delete(walker.uid);
  }
}
