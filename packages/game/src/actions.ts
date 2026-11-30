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
import { levelOf, placedById, productionKind, productionPlaced } from "./domain";
import { workerEfficiency } from "./efficiency";
import { evolutionCost, evolutionsOf } from "./evolution";
import { isAway, register, workersOf, type GameState } from "./state";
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
  workersOf(state, building).length >= slotsForLevel(levelOf(state, building));

export function assign(state: GameState, uid: number, building: string): ActionResult {
  const mon = state.mons.find((candidate) => candidate.uid === uid);
  if (!mon) return fail("Ce Pokémon n'est plus dans la boîte.");
  const kind = productionKind(state, building);
  if (!kind || !placedById(state, building)) return fail("Ce bâtiment n'existe pas.");
  if (mon.job === building) return { ok: true, state };
  if (isAway(state, uid)) return fail("Ce Pokémon est en expédition.");
  if (isFull(state, building)) {
    return fail(`${BUILDINGS[kind].name} est complet. Agrandis-le pour ajouter un poste.`);
  }
  const next = structuredClone(state);
  next.mons.find((candidate) => candidate.uid === uid)!.job = building;
  return { ok: true, state: next };
}

export function unassign(state: GameState, uid: number): ActionResult {
  const next = structuredClone(state);
  const mon = next.mons.find((candidate) => candidate.uid === uid);
  if (!mon) return fail("Ce Pokémon n'est plus dans la boîte.");
  mon.job = null;
  return { ok: true, state: next };
}

/** Répartit tous les Pokémon : les meilleures paires (Pokémon, bâtiment) d'abord. */
export function autoAssign(state: GameState, dex: Dex): ActionResult {
  const next = structuredClone(state);
  for (const mon of next.mons) mon.job = null;
  const pairs = next.mons.flatMap((mon) => {
    const species = dex.get(mon.speciesId);
    if (!species || isAway(next, mon.uid)) return [];
    return productionPlaced(next).map((placed) => ({
      mon,
      id: placed.id,
      value: workerEfficiency(species, BUILDINGS[placed.kind as BuildingId], mon),
    }));
  });
  pairs.sort((a, b) => b.value - a.value);
  for (const { mon, id } of pairs) {
    if (!mon.job && !isFull(next, id)) mon.job = id;
  }
  return { ok: true, state: next };
}

export function upgrade(state: GameState, building: string): ActionResult {
  if (!productionKind(state, building)) return fail("Ce bâtiment ne s'agrandit pas.");
  const cost = upgradeCost(levelOf(state, building));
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
