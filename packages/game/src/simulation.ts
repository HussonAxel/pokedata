import {
  BASE_RATE,
  BUILDINGS,
  OFFLINE_CAP_SECONDS,
  PRODUCTION_ORDER,
  levelMultiplier,
  type BuildingId,
  type ResourceId,
} from "./data";
import { levelOf, productionKind, productionPlaced } from "./domain";
import { workerEfficiency } from "./efficiency";
import { advanceStamina } from "./fatigue";
import { isAway, workersOf, type GameState } from "./state";
import { advanceDaycare } from "./daycare";
import { eventProduction } from "./events";
import { synergyMultiplier } from "./synergies";
import { dayShare, isDay } from "./traits";

/** Bonus de production d'un bâtiment où travaille un légendaire (voir rituals.ts). */
export const GUARDIAN_AURA = 0.25;
import type { Dex } from "./types";

export type Gains = Partial<Record<ResourceId, number>>;

/** Aura des légendaires qui travaillent dans le bâtiment (même en pause). */
export function guardianAura(state: GameState, dex: Dex, buildingId: string): number {
  return (
    workersOf(state, buildingId).filter((mon) => dex.get(mon.speciesId)?.legendary).length *
    GUARDIAN_AURA
  );
}

/** Somme des efficacités des travailleurs d'un bâtiment placé qui ne sont pas en pause. */
export function workforce(state: GameState, dex: Dex, buildingId: string): number {
  const kind = productionKind(state, buildingId);
  if (!kind) return 0;
  const building = BUILDINGS[kind];
  return workersOf(state, buildingId).reduce((sum, mon) => {
    const species = dex.get(mon.speciesId);
    return species && !mon.resting
      ? sum + workerEfficiency(species, building, mon, isDay(state.lastTick) ? 1 : 0)
      : sum;
  }, 0);
}

/** Unités produites par seconde et par point d'efficacité, niveau et synergies compris. */
function unitRate(state: GameState, dex: Dex, buildingId: string): number {
  const kind = productionKind(state, buildingId);
  if (!kind) return 0;
  return (
    BASE_RATE *
    BUILDINGS[kind].pace *
    levelMultiplier(levelOf(state, buildingId)) *
    (synergyMultiplier(state, dex, buildingId) +
      guardianAura(state, dex, buildingId) +
      eventProduction(state, kind))
  );
}

/** Bâtiments placés dans l'ordre de production : les matières premières d'abord. */
const inProductionOrder = (state: GameState) =>
  productionPlaced(state).sort(
    (a, b) =>
      PRODUCTION_ORDER.indexOf(a.kind as BuildingId) -
      PRODUCTION_ORDER.indexOf(b.kind as BuildingId),
  );

/** Production instantanée en unités par seconde, avant manque de matière première. */
export function productionRate(state: GameState, dex: Dex, buildingId: string): number {
  return workforce(state, dex, buildingId) * unitRate(state, dex, buildingId);
}

/** Bilan net par seconde de chaque ressource, consommation de la forge comprise. */
export function netRates(state: GameState, dex: Dex): Gains {
  const rates: Gains = {};
  for (const placed of inProductionOrder(state)) {
    const building = BUILDINGS[placed.kind as BuildingId];
    const rate = productionRate(state, dex, placed.id);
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
  const share = dayShare(state.lastTick, state.lastTick + seconds * 1000);
  // Les multiplicateurs sont lus avant que les pauses ne changent l'état des travailleurs.
  const order = inProductionOrder(state);
  const rates = new Map(order.map((placed) => [placed.id, unitRate(state, dex, placed.id)]));
  // Effort de chaque bâtiment : efficacité × secondes réellement travaillées.
  const effort = new Map<string, number>();
  for (const mon of state.mons) {
    const species = dex.get(mon.speciesId);
    if (!species) continue;
    const kind = mon.job ? productionKind(state, mon.job) : undefined;
    const working = !!kind && !isAway(state, mon.uid);
    const worked = advanceStamina(mon, species, seconds, working);
    if (kind && working && worked > 0) {
      const value = workerEfficiency(species, BUILDINGS[kind], mon, share) * worked;
      effort.set(mon.job!, (effort.get(mon.job!) ?? 0) + value);
    }
  }
  advanceDaycare(state, dex, seconds);
  for (const placed of order) {
    const building = BUILDINGS[placed.kind as BuildingId];
    let produced = (effort.get(placed.id) ?? 0) * rates.get(placed.id)!;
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
