import {
  BUILDINGS,
  RECIPES,
  REGIONS,
  regionUnlockCost,
  slotsForLevel,
  upgradeCost,
  type BuildingId,
  type Cost,
  type RecipeId,
  type ResourceId,
} from "./data";
import { bedsOf, bedsTaken, freeBeds } from "./comfort";
import {
  levelOf,
  placedById,
  productionKind,
  productionPlaced,
  structureKind,
  placedName,
} from "./domain";
import { workerEfficiency } from "./efficiency";
import { evolutionCost, evolutionsOf } from "./evolution";
import { isAway, orderOf, register, workersOf, type GameState } from "./state";
import { STRUCTURES, structureUpgradeCost } from "./structures";
import type { Dex } from "./types";

export type ActionResult<T = unknown> =
  | ({ ok: true; state: GameState } & T)
  | { ok: false; error: string };

export const fail = (error: string) => ({ ok: false as const, error });

export function canPay(state: GameState, cost: Cost): boolean {
  return Object.entries(cost).every(
    ([resource, quantity]) => state.resources[resource as ResourceId] >= quantity,
  );
}

export function pay(state: GameState, cost: Cost) {
  for (const [resource, quantity] of Object.entries(cost)) {
    state.resources[resource as ResourceId] -= quantity;
  }
}

export const scaleCost = (cost: Cost, times: number): Cost =>
  Object.fromEntries(
    Object.entries(cost).map(([resource, quantity]) => [resource, quantity * times]),
  );

/** Le bâtiment placé `building` a-t-il pourvu tous ses postes ? */
export const isFull = (state: GameState, building: string) =>
  workersOf(state, building).length >=
  (state.gardens[building] ? 1 : slotsForLevel(levelOf(state, building)));

export function assign(state: GameState, uid: number, building: string): ActionResult {
  const mon = state.mons.find((candidate) => candidate.uid === uid);
  if (!mon) return fail("Ce Pokémon n'est plus dans la boîte.");
  const kind = productionKind(state, building);
  if ((!kind && !state.gardens[building]) || !placedById(state, building))
    return fail("Ce bâtiment n'existe pas.");
  if (mon.job === building) return { ok: true, state };
  if (isAway(state, uid)) return fail("Ce Pokémon est en expédition.");
  if (isFull(state, building)) {
    return fail(
      `${placedName(state, building)} est complet.` +
        (kind ? " Agrandis-le pour ajouter un poste." : ""),
    );
  }
  // Un Pokémon du PC s'installe au foyer en prenant son poste : il lui faut un lit.
  if (mon.boxed && freeBeds(state) <= 0) {
    return fail(
      `Plus de lit libre pour l'accueillir (${bedsTaken(state)} habitants, ${bedsOf(state)} lits).`,
    );
  }
  const next = structuredClone(state);
  Object.assign(
    next.mons.find((candidate) => candidate.uid === uid)!,
    {
      job: building,
      boxed: false,
    },
  );
  return { ok: true, state: next };
}

export function unassign(state: GameState, uid: number): ActionResult {
  const next = structuredClone(state);
  const mon = next.mons.find((candidate) => candidate.uid === uid);
  if (!mon) return fail("Ce Pokémon n'est plus dans la boîte.");
  mon.job = null;
  return { ok: true, state: next };
}

/**
 * Répartit les habitants : les bâtiments prioritaires se servent d'abord, puis les
 * meilleures paires (Pokémon, bâtiment). Un premier tour donne une personne à chaque
 * bâtiment, le suivant remplit les postes restants.
 */
export function autoAssign(state: GameState, dex: Dex): ActionResult {
  const next = structuredClone(state);
  // Les potagers sont des postes volontaires. On garde le jardinier choisi pour la rotation.
  for (const mon of next.mons) if (mon.job && !next.gardens[mon.job]) mon.job = null;
  const pairs = next.mons.flatMap((mon) => {
    const species = dex.get(mon.speciesId);
    if (!species || mon.job || mon.boxed || isAway(next, mon.uid)) return [];
    return productionPlaced(next).map((placed) => ({
      mon,
      id: placed.id,
      priority: orderOf(next, placed.id).priority,
      value: workerEfficiency(species, BUILDINGS[placed.kind as BuildingId], mon),
    }));
  });
  const open = pairs
    .filter((pair) => !orderOf(next, pair.id).paused)
    .sort((a, b) => b.priority - a.priority || b.value - a.value);
  for (const { mon, id } of open) {
    if (!mon.job && workersOf(next, id).length === 0) mon.job = id;
  }
  for (const { mon, id } of open) {
    if (!mon.job && !isFull(next, id)) mon.job = id;
  }
  return { ok: true, state: next };
}

/** Pourquoi une construction ne peut pas s'agrandir ; rien si elle le peut. */
export function upgradeProblem(state: GameState, building: string): string | null {
  if (productionKind(state, building)) return null;
  const kind = structureKind(state, building);
  if (!kind || STRUCTURES[kind].maxLevel <= 1) return "Ce bâtiment ne s'agrandit pas.";
  const level = levelOf(state, building);
  if (level >= STRUCTURES[kind].maxLevel) return "Il est déjà à son niveau maximal.";
  return level >= state.rank ? `Le niveau ${level + 1} demande le palier ${level + 1}.` : null;
}

/** Coût du prochain niveau d'un bâtiment de production, d'un abri, d'un loisir… */
export function upgradeCostOf(state: GameState, building: string): Cost {
  const kind = structureKind(state, building);
  const level = levelOf(state, building);
  return kind ? structureUpgradeCost(kind, level) : upgradeCost(level);
}

export function upgrade(state: GameState, building: string): ActionResult {
  const problem = upgradeProblem(state, building);
  if (problem) return fail(problem);
  const cost = upgradeCostOf(state, building);
  if (!canPay(state, cost)) return fail("Il manque des ressources pour agrandir ce bâtiment.");
  const next = structuredClone(state);
  pay(next, cost);
  next.buildings[building] = levelOf(next, building) + 1;
  return { ok: true, state: next };
}

export function craft(state: GameState, recipe: RecipeId, quantity = 1): ActionResult {
  if (!Number.isInteger(quantity) || quantity < 1) return fail("Quantité invalide.");
  const cost = scaleCost(RECIPES[recipe].cost, quantity);
  if (!canPay(state, cost)) return fail("Il manque des ressources pour cette fabrication.");
  const next = structuredClone(state);
  pay(next, cost);
  next.resources[recipe] += quantity;
  return { ok: true, state: next };
}

export function evolve(state: GameState, dex: Dex, uid: number, targetId: number): ActionResult {
  const mon = state.mons.find((candidate) => candidate.uid === uid);
  if (!mon) return fail("Ce Pokémon n'est plus dans la boîte.");
  if (!evolutionsOf(dex, mon.speciesId).some((species) => species.id === targetId)) {
    return fail("Cette évolution n'existe pas pour ce Pokémon.");
  }
  const cost = evolutionCost(dex, targetId);
  if (state.resources.candy < cost) return fail(`Il faut ${cost} bonbon(s) pour cette évolution.`);
  const next = structuredClone(state);
  next.resources.candy -= cost;
  next.mons.find((candidate) => candidate.uid === uid)!.speciesId = targetId;
  register(next, targetId, true);
  return { ok: true, state: next };
}

export function unlockRegion(state: GameState, region: number): ActionResult {
  if (region < 1 || region > REGIONS.length) return fail("Région inconnue.");
  if (state.regions.includes(region)) return { ok: true, state };
  const cost = regionUnlockCost(region);
  if (!canPay(state, cost)) return fail("Il manque du savoir ou de l'énergie.");
  const next = structuredClone(state);
  pay(next, cost);
  next.regions.push(region);
  return { ok: true, state: next };
}
