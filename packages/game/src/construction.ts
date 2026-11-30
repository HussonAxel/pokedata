import { canPay, fail, pay, type ActionResult } from "./actions";
import { BUILDINGS, type BuildingId } from "./data";
import {
  KIND_NAMES,
  buildCost,
  canBuyPlot,
  copiesOf,
  domainLevel,
  maxCopies,
  placedById,
  placementProblem,
  plotCost,
  type PlacementProblem,
} from "./domain";
import type { GameState } from "./state";

/*
 * Actions du mode construction : déplacer un bâtiment, en bâtir un nouvel exemplaire,
 * acheter une parcelle. Toutes vérifient le placement (parcelles possédées, chemins,
 * chevauchements) avant de toucher à la partie.
 */

const PROBLEMS: Record<Exclude<PlacementProblem, null>, string> = {
  outside: "Ce terrain ne t'appartient pas encore : achète la parcelle d'abord.",
  road: "On ne construit pas sur les chemins.",
  overlap: "Un autre bâtiment occupe déjà cet endroit.",
};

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
  return { ok: true, state: next };
}

/** Bâtit un exemplaire de plus d'un bâtiment de production. */
export function buildNew(
  state: GameState,
  kind: BuildingId,
  x: number,
  y: number,
): ActionResult<{ id: string }> {
  if (!BUILDINGS[kind]) return fail("Ce bâtiment ne se construit pas.");
  if (copiesOf(state, kind) >= maxCopies(state)) {
    return fail(
      `Le domaine (niveau ${domainLevel(state)}) n'accueille pas d'autre ${KIND_NAMES[kind]} : achète des parcelles pour le faire grandir.`,
    );
  }
  const problem = placementProblem(state, kind, x, y);
  if (problem) return fail(PROBLEMS[problem]);
  const cost = buildCost(state, kind);
  if (!canPay(state, cost)) return fail("Il manque des ressources pour cette construction.");
  const next = structuredClone(state);
  pay(next, cost);
  // Le premier exemplaire porte le nom de son type ; les suivants sont numérotés.
  const id = placedById(next, kind) ? `${kind}-${next.domain.nextId++}` : kind;
  next.domain.placed.push({ id, kind, x, y });
  next.buildings[id] = 1;
  return { ok: true, state: next, id };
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
