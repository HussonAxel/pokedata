import {
  BASE_RATE,
  BUILDINGS,
  OFFLINE_CAP_SECONDS,
  PRODUCTION_ORDER,
  levelMultiplier,
  type BuildingId,
  type ResourceId,
} from "./data";
import { efficiency } from "./efficiency";
import { workersOf, type GameState } from "./state";
import type { Dex } from "./types";

export type Gains = Partial<Record<ResourceId, number>>;

/** Somme des efficacités des travailleurs d'un bâtiment. */
export function workforce(state: GameState, dex: Dex, buildingId: BuildingId): number {
  const building = BUILDINGS[buildingId];
  return workersOf(state, buildingId).reduce((sum, mon) => {
    const species = dex.get(mon.speciesId);
    return species ? sum + efficiency(species, building, mon.level) : sum;
  }, 0);
}

/** Production théorique en unités par seconde, avant manque de matière première. */
export function productionRate(state: GameState, dex: Dex, buildingId: BuildingId): number {
  const building = BUILDINGS[buildingId];
  return (
    workforce(state, dex, buildingId) *
    BASE_RATE *
    building.pace *
    levelMultiplier(state.buildings[buildingId])
  );
}

/** Bilan net par seconde de chaque ressource, consommation de la forge comprise. */
export function netRates(state: GameState, dex: Dex): Gains {
  const rates: Gains = {};
  for (const id of PRODUCTION_ORDER) {
    const building = BUILDINGS[id];
    const rate = productionRate(state, dex, id);
    rates[building.produces] = (rates[building.produces] ?? 0) + rate;
    for (const [resource, quantity] of Object.entries(building.consumes ?? {})) {
      const key = resource as ResourceId;
      rates[key] = (rates[key] ?? 0) - rate * quantity;
    }
  }
  return rates;
}

/**
 * Avance la simulation de `seconds` secondes, en place. Les bâtiments qui consomment
 * produisent au plus ce que leurs matières premières permettent.
 */
export function advanceInPlace(state: GameState, dex: Dex, seconds: number): Gains {
  const gained: Gains = {};
  if (seconds <= 0) return gained;
  for (const id of PRODUCTION_ORDER) {
    const building = BUILDINGS[id];
    let produced = productionRate(state, dex, id) * seconds;
    if (produced <= 0) continue;
    const inputs = Object.entries(building.consumes ?? {}) as [ResourceId, number][];
    for (const [resource, quantity] of inputs) {
      produced = Math.min(produced, state.resources[resource] / quantity);
    }
    if (produced <= 0) continue;
    for (const [resource, quantity] of inputs) state.resources[resource] -= produced * quantity;
    state.resources[building.produces] += produced;
    gained[building.produces] = (gained[building.produces] ?? 0) + produced;
  }
  return gained;
}

/**
 * Simule le temps écoulé depuis `state.lastTick`, plafonné à `cap` secondes.
 * Renvoie un nouvel état ; l'ancien n'est pas modifié.
 */
export function catchUp(
  state: GameState,
  dex: Dex,
  now: number,
  cap: number = OFFLINE_CAP_SECONDS,
): { state: GameState; gained: Gains; seconds: number } {
  const next = structuredClone(state);
  const seconds = Math.min(cap, Math.max(0, (now - state.lastTick) / 1000));
  const gained = advanceInPlace(next, dex, seconds);
  next.lastTick = now;
  return { state: next, gained, seconds };
}
