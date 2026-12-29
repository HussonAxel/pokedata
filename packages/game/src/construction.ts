import { canPay, fail, pay, type ActionResult } from "./actions";
import { BUILDINGS, type BuildingId, type Cost, type ResourceId } from "./data";
import {
  FOOTPRINTS,
  KIND_NAMES,
  buildCost,
  canBuyPlot,
  copiesOf,
  domainLevel,
  isUnique,
  limitOf,
  placedById,
  placementProblem,
  plotCost,
  type BuildingKind,
  type Placed,
  type PlacementProblem,
} from "./domain";
import { canPave, tileIndex, tileX, tileY } from "./paths";
import { newGarden } from "./garden";
import type { GameState } from "./state";
import { STRUCTURES, isStructure, type StructureId } from "./structures";

/*
 * Actions du mode construction : bâtir, déplacer, démolir, tracer des chemins, acheter une
 * parcelle. Toutes vérifient le placement (parcelles possédées,
 * chevauchements) avant de toucher à la partie.
 */

const PROBLEMS: Record<Exclude<PlacementProblem, null>, string> = {
  outside: "Ce terrain ne t'appartient pas encore : achète la parcelle d'abord.",
  overlap: "Un autre bâtiment occupe déjà cet endroit.",
};

/** Un bâtiment posé sur un chemin l'efface. */
function clearPaths(state: GameState, { kind, x, y }: Placed) {
  const { w, h } = FOOTPRINTS[kind];
  state.domain.paths = state.domain.paths.filter((tile) => {
    const tx = tileX(tile);
    const ty = tileY(tile);
    return tx < x || tx >= x + w || ty < y || ty >= y + h;
  });
}

/** Déplace un bâtiment placé ; ses travailleurs le suivent. */
export function moveBuilding(state: GameState, id: string, x: number, y: number): ActionResult {
  const placed = placedById(state, id);
  if (!placed) return fail("Ce bâtiment n'existe pas.");
  if (placed.x === x && placed.y === y) return { ok: true, state };
  const problem = placementProblem(state, placed.kind, x, y, id);
  if (problem) return fail(PROBLEMS[problem]);
  const next = structuredClone(state);
  const moved = placedById(next, id)!;
  moved.x = x;
  moved.y = y;
  clearPaths(next, moved);
  return { ok: true, state: next };
}

/** Palier du foyer qui débloque une construction. */
export const rankFor = (kind: BuildingKind) =>
  isStructure(kind) ? STRUCTURES[kind].rank : kind === "kitchen" ? 2 : 1;

/** Pourquoi on ne peut pas bâtir ce type en ce moment, coût mis à part. */
export function buildProblem(state: GameState, kind: BuildingId | StructureId): string | null {
  const rank = rankFor(kind);
  if (state.rank < rank) return `Se débloque au palier ${rank}.`;
  if (copiesOf(state, kind) < limitOf(state, kind)) return null;
  if (!isStructure(kind)) {
    return `Le domaine (niveau ${domainLevel(state)}) n'accueille pas d'autre ${KIND_NAMES[kind]} : achète des parcelles pour le faire grandir.`;
  }
  return STRUCTURES[kind].category === "decor"
    ? "Tu en as déjà posé le maximum."
    : "Tu en as déjà le maximum. Le prochain palier du foyer en permettra un de plus.";
}

/** Bâtit un exemplaire de plus d'un bâtiment de production, d'un abri, d'un décor… */
export function buildNew(
  state: GameState,
  kind: BuildingId | StructureId,
  x: number,
  y: number,
): ActionResult<{ id: string }> {
  if (!isStructure(kind) && !BUILDINGS[kind]) return fail("Ce bâtiment ne se construit pas.");
  const refusal = buildProblem(state, kind);
  if (refusal) return fail(refusal);
  const problem = placementProblem(state, kind, x, y);
  if (problem) return fail(PROBLEMS[problem]);
  const cost = buildCost(state, kind);
  if (!canPay(state, cost)) return fail("Il manque des ressources pour cette construction.");
  const next = structuredClone(state);
  pay(next, cost);
  // Le premier exemplaire porte le nom de son type ; les suivants sont numérotés.
  const id = placedById(next, kind) ? `${kind}-${next.domain.nextId++}` : kind;
  const placed: Placed = { id, kind, x, y };
  next.domain.placed.push(placed);
  next.buildings[id] = 1;
  if (kind === "garden") next.gardens[id] = newGarden();
  if (kind === "cistern") next.cisterns[id] = 0;
  clearPaths(next, placed);
  return { ok: true, state: next, id };
}

/** Part du prix de construction rendue à la démolition. */
const REFUND = 0.5;

/** Un bâtiment démoli rend la moitié de ce qu'a coûté le dernier exemplaire de son type. */
export function demolishRefund(state: GameState, kind: BuildingKind): Cost {
  if (isUnique(kind)) return {};
  const placed = [...state.domain.placed];
  placed.splice(placed.map((entry) => entry.kind).lastIndexOf(kind), 1);
  const before: GameState = { ...state, domain: { ...state.domain, placed } };
  return Object.fromEntries(
    Object.entries(buildCost(before, kind as BuildingId | StructureId))
      .map(([id, quantity]) => [id, Math.floor(quantity * REFUND)] as const)
      .filter(([, quantity]) => quantity > 0),
  );
}

/** Pourquoi un bâtiment ne peut pas être démoli ; rien s'il le peut. */
export function demolishProblem(state: GameState, id: string): string | null {
  const placed = placedById(state, id);
  if (!placed) return "Ce bâtiment n'existe pas.";
  if (isUnique(placed.kind)) return "Le foyer ne peut pas s'en passer.";
  return !isStructure(placed.kind) && copiesOf(state, placed.kind) <= 1
    ? "C'est ton seul exemplaire : le foyer en a besoin."
    : null;
}

export function demolish(state: GameState, id: string): ActionResult<{ refund: Cost }> {
  const problem = demolishProblem(state, id);
  if (problem) return fail(problem);
  const refund = demolishRefund(state, placedById(state, id)!.kind);
  const next = structuredClone(state);
  next.domain.placed = next.domain.placed.filter((entry) => entry.id !== id);
  delete next.buildings[id];
  delete next.orders[id];
  delete next.gardens[id];
  delete next.cisterns[id];
  for (const mon of next.mons) {
    if (mon.job === id) mon.job = null;
    if (mon.home === id) mon.home = null;
  }
  for (const member of next.run?.team ?? []) if (member.job === id) member.job = null;
  for (const [resource, quantity] of Object.entries(refund)) {
    next.resources[resource as ResourceId] += quantity;
  }
  return { ok: true, state: next, refund };
}

/** Trace ou efface un chemin sur une série de tuiles ; celles qui ne conviennent pas sont ignorées. */
export function editPaths(
  state: GameState,
  tiles: readonly { x: number; y: number }[],
  mode: "draw" | "erase",
): ActionResult {
  const paths = new Set(state.domain.paths);
  const before = paths.size;
  for (const { x, y } of tiles) {
    if (mode === "erase") paths.delete(tileIndex(x, y));
    else if (canPave(state, x, y)) paths.add(tileIndex(x, y));
  }
  if (paths.size === before) return { ok: true, state };
  const next = structuredClone(state);
  next.domain.paths = [...paths].sort((a, b) => a - b);
  return { ok: true, state: next };
}

/** Achète une parcelle qui touche le domaine ; le niveau du domaine monte d'un cran. */
export function buyPlot(state: GameState, index: number): ActionResult {
  if (state.domain.plots.includes(index)) return fail("Cette parcelle est déjà à toi.");
  if (!canBuyPlot(state, index)) return fail("Achète d'abord une parcelle qui touche ton domaine.");
  const cost = plotCost(state);
  if (!canPay(state, cost)) return fail("Il manque des ressources pour acheter cette parcelle.");
  const next = structuredClone(state);
  pay(next, cost);
  next.domain.plots.push(index);
  return { ok: true, state: next };
}
