import { BUILDING_IDS, BUILDINGS, type BuildingId, type Cost } from "./data";
import type { GameState } from "./state";
import { STRUCTURES, STRUCTURE_IDS, isStructure, type StructureId } from "./structures";

/*
 * Le domaine : un terrain découpé en parcelles de 13 × 10 tuiles. On en possède une
 * partie, on achète les autres pour s'agrandir. Les parcelles possédées forment une
 * seule prairie continue : chaque bâtiment est une instance placée librement (sur la
 * grille de tuiles), à cheval sur plusieurs parcelles si elles sont toutes possédées.
 *
 * Le premier exemplaire d'un bâtiment porte le nom de son type (« orchard ») : les
 * travailleurs et les niveaux d'avant le domaine libre restent valides tels quels.
 */

export type BuildingKind = BuildingId | "center" | "daycare" | StructureId;

export interface Placed {
  id: string;
  kind: BuildingKind;
  /** Coin haut-gauche, en tuiles. */
  x: number;
  y: number;
}

export interface DomainState {
  placed: Placed[];
  /** Parcelles possédées, par index (rangée × PLOTS_X + colonne). */
  plots: number[];
  /** Tuiles de chemin, par index (rangée × WORLD_W + colonne). */
  paths: number[];
  /** Compteur des identifiants d'exemplaires supplémentaires. */
  nextId: number;
}

export const PLOT_W = 13;
export const PLOT_H = 10;
export const PLOTS_X = 5;
export const PLOTS_Y = 4;
export const WORLD_W = PLOT_W * PLOTS_X;
export const WORLD_H = PLOT_H * PLOTS_Y;

/** Le bloc central de 3 × 3 parcelles, celui du domaine d'origine. */
export const INITIAL_PLOTS: readonly number[] = [1, 2, 3, 6, 7, 8, 11, 12, 13];

export const plotIndex = (col: number, row: number) => row * PLOTS_X + col;
export const plotCol = (index: number) => index % PLOTS_X;
export const plotRow = (index: number) => Math.floor(index / PLOTS_X);

/** Emprise de chaque bâtiment, en tuiles. */
export const FOOTPRINTS: Readonly<Record<BuildingKind, { w: number; h: number }>> = {
  orchard: { w: 6, h: 6 },
  spring: { w: 5, h: 4 },
  quarry: { w: 3, h: 3 },
  forge: { w: 5, h: 4 },
  generator: { w: 3, h: 4 },
  spinnery: { w: 5, h: 4 },
  lab: { w: 7, h: 4 },
  kitchen: { w: 4, h: 3 },
  center: { w: 4, h: 4 },
  daycare: { w: 3, h: 5 },
  ...(Object.fromEntries(STRUCTURE_IDS.map((id) => [id, STRUCTURES[id].size])) as Record<
    StructureId,
    { w: number; h: number }
  >),
};

export const KIND_NAMES: Readonly<Record<BuildingKind, string>> = {
  ...(Object.fromEntries(BUILDING_IDS.map((id) => [id, BUILDINGS[id].name])) as Record<
    BuildingId,
    string
  >),
  center: "Centre Pokémon",
  daycare: "Pension",
  ...(Object.fromEntries(STRUCTURE_IDS.map((id) => [id, STRUCTURES[id].name])) as Record<
    StructureId,
    string
  >),
};

const isProduction = (kind: BuildingKind): kind is BuildingId =>
  (BUILDING_IDS as readonly string[]).includes(kind);

export const plotAt = (x: number, y: number) =>
  x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H
    ? -1
    : plotIndex(Math.floor(x / PLOT_W), Math.floor(y / PLOT_H));

/** Place un bâtiment comme sur la carte d'origine : à droite de sa parcelle, centré. */
function defaultSpot(kind: BuildingKind, col: number, row: number): Placed {
  const { w, h } = FOOTPRINTS[kind];
  return {
    id: kind,
    kind,
    x: col * PLOT_W + PLOT_W - 1 - w,
    y: row * PLOT_H + 1 + Math.max(1, Math.floor((PLOT_H - 1 - h) / 2)),
  };
}

export function newDomain(): DomainState {
  const layout: [BuildingKind, number, number][] = [
    ["orchard", 1, 0],
    ["spring", 2, 0],
    ["quarry", 3, 0],
    ["lab", 1, 1],
    ["center", 2, 1],
    ["generator", 3, 1],
    ["forge", 1, 2],
    ["spinnery", 2, 2],
    ["daycare", 3, 2],
  ];
  return {
    placed: layout.map(([kind, col, row]) => defaultSpot(kind, col, row)),
    plots: [...INITIAL_PLOTS],
    paths: [],
    nextId: 2,
  };
}

export const placedById = (state: GameState, id: string) =>
  state.domain.placed.find((entry) => entry.id === id);

/** Type d'un bâtiment placé ; un identifiant inconnu qui nomme un type compte pour ce type. */
export function kindOf(state: GameState, id: string): BuildingKind | undefined {
  return (
    placedById(state, id)?.kind ??
    ((BUILDING_IDS as readonly string[]).includes(id) ? (id as BuildingId) : undefined)
  );
}

/** Type de production d'un bâtiment placé ; rien pour ce qui ne produit pas. */
export function productionKind(state: GameState, id: string): BuildingId | undefined {
  const kind = kindOf(state, id);
  return kind && isProduction(kind) ? kind : undefined;
}

/** Bâtiments de production placés. */
export const productionPlaced = (state: GameState) =>
  state.domain.placed.filter((entry) => isProduction(entry.kind));

/** Construction placée (abri, entrepôt, loisir, décor) d'après son identifiant. */
export function structureKind(state: GameState, id: string): StructureId | undefined {
  const kind = placedById(state, id)?.kind;
  return kind && isStructure(kind) ? kind : undefined;
}

export const levelOf = (state: GameState, id: string) => state.buildings[id] ?? 1;

/** Le Centre et la Pension sont uniques ; le reste se construit selon le niveau du domaine. */
export const isUnique = (kind: BuildingKind) => kind === "center" || kind === "daycare";

/** Le niveau du domaine monte d'un cran par parcelle achetée. */
export const domainLevel = (state: GameState) =>
  1 + state.domain.plots.filter((plot) => !INITIAL_PLOTS.includes(plot)).length;

/** Nombre d'exemplaires permis par type de production : un de plus tous les deux niveaux. */
export const maxCopies = (state: GameState) => 1 + Math.floor((domainLevel(state) - 1) / 2);

export const copiesOf = (state: GameState, kind: BuildingKind) =>
  state.domain.placed.filter((entry) => entry.kind === kind).length;

/** Décors qu'on peut poser de chaque sorte. */
const DECOR_LIMIT = 30;

/** Nombre d'exemplaires permis de ce type : la terre pour la production, le palier pour le reste. */
export function limitOf(state: GameState, kind: BuildingKind): number {
  if (isUnique(kind)) return 1;
  if (!isStructure(kind)) return maxCopies(state);
  const { category, rank } = STRUCTURES[kind];
  if (category === "decor") return DECOR_LIMIT;
  return Math.max(1, state.rank + 1 - rank);
}

/**
 * Coût d'un exemplaire de plus : il grimpe avec ceux déjà construits. Le décor garde son
 * prix, pour qu'on en pose sans compter.
 */
export function buildCost(state: GameState, kind: BuildingId | StructureId): Cost {
  if (isStructure(kind)) {
    const { cost, category } = STRUCTURES[kind];
    if (category === "decor") return cost;
    const factor = 1 + 0.5 * copiesOf(state, kind);
    return Object.fromEntries(
      Object.entries(cost).map(([id, quantity]) => [id, Math.round(quantity * factor)]),
    );
  }
  const owned = Math.max(1, copiesOf(state, kind));
  return { ore: 40 * owned, fibers: 20 * owned, ingots: 8 * owned, knowledge: 10 * owned };
}

/** Coût de la prochaine parcelle : il grimpe à chaque achat. */
export function plotCost(state: GameState): Cost {
  const bought = domainLevel(state) - 1;
  const factor = 1 + bought * 0.6;
  return {
    ore: Math.round(40 * factor),
    fibers: Math.round(20 * factor),
    knowledge: Math.round(15 * factor),
  };
}

/** Une parcelle s'achète si elle touche (par un côté) une parcelle déjà possédée. */
export function canBuyPlot(state: GameState, index: number): boolean {
  if (index < 0 || index >= PLOTS_X * PLOTS_Y) return false;
  if (state.domain.plots.includes(index)) return false;
  const col = plotCol(index);
  const row = plotRow(index);
  return [
    [col - 1, row],
    [col + 1, row],
    [col, row - 1],
    [col, row + 1],
  ].some(
    ([c, r]) =>
      c! >= 0 &&
      r! >= 0 &&
      c! < PLOTS_X &&
      r! < PLOTS_Y &&
      state.domain.plots.includes(plotIndex(c!, r!)),
  );
}

export type PlacementProblem = "outside" | "overlap" | null;

/**
 * Le bâtiment tient-il là ? Il doit rester dans des parcelles possédées, sans chevaucher
 * un autre bâtiment (on ignore `ignore`, celui qu'on déplace).
 */
export function placementProblem(
  state: GameState,
  kind: BuildingKind,
  x: number,
  y: number,
  ignore?: string,
): PlacementProblem {
  const { w, h } = FOOTPRINTS[kind];
  for (let ty = y; ty < y + h; ty++) {
    for (let tx = x; tx < x + w; tx++) {
      const plot = plotAt(tx, ty);
      if (plot < 0 || !state.domain.plots.includes(plot)) return "outside";
    }
  }
  const overlaps = state.domain.placed.some((other) => {
    if (other.id === ignore) return false;
    const size = FOOTPRINTS[other.kind];
    return x < other.x + size.w && other.x < x + w && y < other.y + size.h && other.y < y + h;
  });
  return overlaps ? "overlap" : null;
}

/** Distance en tuiles entre les bords de deux bâtiments (0 s'ils se touchent). */
export function gapBetween(a: Placed, b: Placed): number {
  const sa = FOOTPRINTS[a.kind];
  const sb = FOOTPRINTS[b.kind];
  const dx = Math.max(0, b.x - (a.x + sa.w), a.x - (b.x + sb.w));
  const dy = Math.max(0, b.y - (a.y + sa.h), a.y - (b.y + sb.h));
  return Math.max(dx, dy);
}

/** Nom affiché d'un bâtiment placé : « Verger », « Verger 2 »… */
export function placedName(state: GameState, id: string): string {
  const kind = kindOf(state, id);
  if (!kind) return id;
  if (kind === "garden" || kind === "cistern") {
    const copies = state.domain.placed.filter((entry) => entry.kind === kind);
    if (copies.length === 1) return KIND_NAMES[kind];
    return `${KIND_NAMES[kind]} ${copies.findIndex((entry) => entry.id === id) + 1}`;
  }
  const copy = id.match(/-(\d+)$/)?.[1];
  return copy ? `${KIND_NAMES[kind]} ${copy}` : KIND_NAMES[kind];
}
