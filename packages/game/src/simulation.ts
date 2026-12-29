import {
  BASE_RATE,
  BUILDINGS,
  OFFLINE_CAP_SECONDS,
  PRODUCTION_ORDER,
  levelMultiplier,
  type BuildingId,
  type ResourceId,
} from "./data";
import {
  BERRIES_PER_MINUTE,
  BOND_PER_MINUTE,
  HAPPY,
  LODGING,
  MEALS_PER_MINUTE,
  MOOD_PER_MINUTE,
  PACES,
  WATER_PER_MINUTE,
  closedKey,
  colonyPlan,
  comfortOf,
  driveOf,
  isOpen,
  residentsOf,
  upkeepOf,
  type ColonyPlan,
} from "./comfort";
import { levelOf, productionKind, productionPlaced, type Placed } from "./domain";
import { workerEfficiency } from "./efficiency";
import { advanceStamina } from "./fatigue";
import { isAway, orderOf, workersOf, type GameState } from "./state";
import { advanceDaycare } from "./daycare";
import { eventProduction } from "./events";
import { SERVICE_BONUS, servedBuildings } from "./paths";
import { storageCap } from "./storage";
import { synergyMultiplier } from "./synergies";
import { dayShare, isDay } from "./traits";
import type { Dex } from "./types";
import { WEATHER_SLOT_MS, weatherAt } from "./weather";
import { gardenStatus, growGardens, irrigationPlan } from "./garden";

/** Bonus de production d'un bâtiment où travaille un légendaire (voir rituals.ts). */
export const GUARDIAN_AURA = 0.25;

export type Gains = Partial<Record<ResourceId, number>>;

/** Aura des légendaires qui travaillent dans le bâtiment (même en pause). */
export function guardianAura(state: GameState, dex: Dex, buildingId: string): number {
  return (
    workersOf(state, buildingId).filter((mon) => dex.get(mon.speciesId)?.legendary).length *
    GUARDIAN_AURA
  );
}

/**
 * Somme des efficacités des travailleurs d'un bâtiment placé qui ne sont pas en pause,
 * humeur et complicité comprises.
 */
export function workforce(state: GameState, dex: Dex, buildingId: string): number {
  const kind = productionKind(state, buildingId);
  if (!kind || orderOf(state, buildingId).paused) return 0;
  const building = BUILDINGS[kind];
  return workersOf(state, buildingId).reduce((sum, mon) => {
    const species = dex.get(mon.speciesId);
    return species && !mon.resting
      ? sum + workerEfficiency(species, building, mon, isDay(state.lastTick) ? 1 : 0) * driveOf(mon)
      : sum;
  }, 0);
}

/** Un bonus ou un malus de production, avec d'où il vient. */
export interface ProductionBonus {
  name: string;
  value: number;
}

/** Bonus d'un bâtiment, qui s'additionnent : voisinage, légendaire, semaine, météo, chemin. */
export function productionBonuses(
  state: GameState,
  dex: Dex,
  buildingId: string,
  served: ReadonlySet<string> = servedBuildings(state),
): ProductionBonus[] {
  const kind = productionKind(state, buildingId);
  if (!kind) return [];
  const weather = weatherAt(state.lastTick);
  return [
    { name: "Synergies", value: synergyMultiplier(state, dex, buildingId) - 1 },
    { name: "Aura légendaire", value: guardianAura(state, dex, buildingId) },
    { name: "Événement de la semaine", value: eventProduction(state, kind) },
    { name: weather.name, value: weather.production[kind] ?? 0 },
    { name: "Desservi par un chemin", value: served.has(buildingId) ? SERVICE_BONUS : 0 },
  ].filter((bonus) => Math.abs(bonus.value) > 1e-9);
}

/** Même par grand mauvais temps, un bâtiment garde un dixième de sa production. */
const MIN_MULTIPLIER = 0.1;

/** Unités produites par seconde et par point d'efficacité, niveau, rythme et bonus compris. */
function unitRate(
  state: GameState,
  dex: Dex,
  buildingId: string,
  served?: ReadonlySet<string>,
): number {
  const kind = productionKind(state, buildingId);
  if (!kind) return 0;
  const bonus = productionBonuses(state, dex, buildingId, served).reduce(
    (sum, entry) => sum + entry.value,
    1,
  );
  return (
    BASE_RATE *
    BUILDINGS[kind].pace *
    levelMultiplier(levelOf(state, buildingId)) *
    PACES[state.pace].production *
    Math.max(MIN_MULTIPLIER, bonus)
  );
}

/** Les matières premières d'abord, puis les transformations par priorité. */
const inProductionOrder = (state: GameState) => {
  const rank = (placed: Placed) => {
    const index = PRODUCTION_ORDER.indexOf(placed.kind as BuildingId);
    const consumes = BUILDINGS[placed.kind as BuildingId].consumes;
    return consumes ? 100 * (3 - orderOf(state, placed.id).priority) + index : index;
  };
  return productionPlaced(state).sort((a, b) => rank(a) - rank(b));
};

/** Production instantanée en unités par seconde, avant manque de matière première. */
export function productionRate(
  state: GameState,
  dex: Dex,
  buildingId: string,
  served?: ReadonlySet<string>,
): number {
  return workforce(state, dex, buildingId) * unitRate(state, dex, buildingId, served);
}

/** Ce que boivent et mangent les habitants, en unités par seconde. */
export function appetite(state: GameState): { berries: number; meals: number; water: number } {
  const weather = weatherAt(state.lastTick);
  const people = residentsOf(state).length / 60;
  return {
    berries: people * BERRIES_PER_MINUTE * weather.hunger,
    meals: people * MEALS_PER_MINUTE * weather.hunger,
    water: people * WATER_PER_MINUTE * weather.thirst,
  };
}

/** Variation réelle sur la minute qui vient, exprimée par seconde comme les débits.
 * Une récolte, un stock à préserver ou une réserve pleine changent le bilan. */
export function netRates(state: GameState, dex: Dex): Gains {
  const next = structuredClone(state);
  advanceInPlace(next, dex, 60);
  const rates: Gains = {};
  for (const id of Object.keys(state.resources) as ResourceId[]) {
    const delta = next.resources[id] - state.resources[id];
    if (Math.abs(delta) > 1e-9) rates[id] = delta / 60;
  }
  return rates;
}

export type BuildingStatus =
  /** Mis à l'arrêt par le joueur. */
  | "paused"
  | "empty"
  /** Réserve pleine : la production attend. */
  | "full"
  /** Il manque une matière première. */
  | "starved"
  /** Toute l'équipe est en pause. */
  | "resting"
  | "working";

/** Matière première qui manque à un bâtiment, réserve demandée comprise. */
export function missingInput(state: GameState, buildingId: string): ResourceId | null {
  const kind = productionKind(state, buildingId);
  if (!kind) return null;
  const { reserve } = orderOf(state, buildingId);
  for (const [resource, quantity] of Object.entries(BUILDINGS[kind].consumes ?? {})) {
    if (state.resources[resource as ResourceId] - reserve < quantity * 0.1) {
      return resource as ResourceId;
    }
  }
  return null;
}

/** Où en est un bâtiment de production, pour le signaler sur la carte. */
export function buildingStatus(state: GameState, buildingId: string): BuildingStatus {
  const kind = productionKind(state, buildingId);
  if (!kind) return "working";
  if (orderOf(state, buildingId).paused) return "paused";
  const workers = workersOf(state, buildingId).filter((mon) => !isAway(state, mon.uid));
  if (workers.length === 0) return "empty";
  const product = BUILDINGS[kind].produces;
  if (state.resources[product] >= storageCap(state, product) - 0.5) return "full";
  if (missingInput(state, buildingId)) return "starved";
  return workers.every((mon) => mon.resting) ? "resting" : "working";
}

/** Durée maximale d'un pas de simulation : assez court pour suivre stocks, météo et humeur. */
const MAX_STEP = 120;

/** Ce qui reste vrai pendant tout un rattrapage : personne ne construit entre-temps. */
interface Setup {
  order: Placed[];
  served: ReadonlySet<string>;
  plan: ColonyPlan;
  irrigation: ReturnType<typeof irrigationPlan>;
}

function produce(state: GameState, dex: Dex, seconds: number, setup: Setup, gained: Gains) {
  const { order, served, plan } = setup;
  const share = dayShare(state.lastTick, state.lastTick + seconds * 1000);
  const pace = PACES[state.pace];
  // Les multiplicateurs sont lus avant que les pauses ne changent l'état des travailleurs.
  const rates = new Map(
    order.map((placed) => [placed.id, unitRate(state, dex, placed.id, served)]),
  );
  /** Un bâtiment à l'arrêt ou dont la réserve est pleine laisse son équipe se reposer. */
  const idle = new Set(
    order
      .filter(({ id, kind }) => {
        const product = BUILDINGS[kind as BuildingId].produces;
        return orderOf(state, id).paused || state.resources[product] >= storageCap(state, product);
      })
      .map((placed) => placed.id),
  );
  const gardening = new Map<string, number>();
  // Effort de chaque bâtiment : efficacité × secondes réellement travaillées.
  const effort = new Map<string, number>();
  for (const mon of state.mons) {
    const species = dex.get(mon.speciesId);
    if (!species) continue;
    const kind = mon.job ? productionKind(state, mon.job) : undefined;
    const garden = mon.job && state.gardens[mon.job];
    const tending = garden && ["tank", "stock", "rain"].includes(gardenStatus(state, mon.job!));
    const working =
      (!!kind || !!tending) && !mon.boxed && !isAway(state, mon.uid) && !idle.has(mon.job!);
    const lodging = plan.lodging.get(mon.uid);
    const worked = advanceStamina(mon, species, seconds, working, {
      drain: pace.drain,
      rest: lodging ? LODGING[lodging.fit].rest : 1,
    });
    if (garden) gardening.set(mon.job!, worked);
    if (kind && working && worked > 0) {
      const value = workerEfficiency(species, BUILDINGS[kind], mon, share) * driveOf(mon) * worked;
      effort.set(mon.job!, (effort.get(mon.job!) ?? 0) + value);
    }
  }
  for (const placed of order) {
    const building = BUILDINGS[placed.kind as BuildingId];
    const product = building.produces;
    let produced = (effort.get(placed.id) ?? 0) * rates.get(placed.id)!;
    produced = Math.min(produced, storageCap(state, product) - state.resources[product]);
    const { reserve } = orderOf(state, placed.id);
    const inputs = Object.entries(building.consumes ?? {}) as [ResourceId, number][];
    for (const [resource, quantity] of inputs) {
      produced = Math.min(produced, (state.resources[resource] - reserve) / quantity);
    }
    if (produced <= 0) continue;
    for (const [resource, quantity] of inputs) {
      state.resources[resource] = Math.max(0, state.resources[resource] - produced * quantity);
    }
    state.resources[product] += produced;
    gained[product] = (gained[product] ?? 0) + produced;
  }
  return gardening;
}

/** Prend ce qu'il faut dans la réserve et renvoie la part couverte, de 0 à 1. */
function take(state: GameState, resource: ResourceId, needed: number): number {
  if (needed <= 0) return 1;
  const taken = Math.min(needed, Math.max(0, state.resources[resource]));
  state.resources[resource] -= taken;
  return taken / needed;
}

/** Repas, eau et entretien des loisirs. Les repas partent d'abord, les baies complètent. */
function consume(state: GameState, seconds: number) {
  const need = appetite(state);
  if (need.berries > 0) {
    const meals = take(state, "meals", need.meals * seconds);
    const hungry = 1 - meals;
    state.supply = {
      meals,
      berries: hungry > 0 ? hungry * take(state, "berries", need.berries * seconds * hungry) : 0,
      water: take(state, "water", need.water * seconds),
    };
  }
  for (const placed of state.domain.placed) {
    if (!isOpen(state, placed)) continue;
    for (const [resource, quantity] of upkeepOf(state, placed)) {
      take(state, resource, (quantity * seconds) / 60);
    }
  }
}

/** L'humeur rejoint le confort ; un Pokémon heureux s'attache. */
function live(state: GameState, dex: Dex, seconds: number, plan: ColonyPlan) {
  const drift = (MOOD_PER_MINUTE * seconds) / 60;
  for (const mon of plan.residents) {
    const { total } = comfortOf(state, dex, mon, plan);
    mon.mood += Math.max(-drift, Math.min(drift, total - mon.mood));
    if (mon.mood >= HAPPY) {
      mon.bond = Math.min(100, mon.bond + (BOND_PER_MINUTE * seconds) / 60);
    }
  }
}

/**
 * Avance la simulation de `seconds` secondes, en place, par pas de deux minutes au plus.
 * Les bâtiments qui consomment produisent au plus ce que leurs matières premières
 * permettent, et tous s'arrêtent quand la réserve est pleine.
 */
export function advanceInPlace(
  state: GameState,
  dex: Dex,
  seconds: number,
  afterStep?: (snapshot: GameState) => void,
): Gains {
  const gained: Gains = {};
  if (seconds <= 0) return gained;
  const setup: Setup = {
    order: inProductionOrder(state),
    served: servedBuildings(state),
    plan: colonyPlan(state, dex),
    irrigation: irrigationPlan(state),
  };
  let closed = closedKey(state);
  let left = seconds;
  let untilSample = MAX_STEP;
  while (left > 1e-9) {
    // Une averse qui commence (ou se termine) en cours de pas ne doit pas arroser deux fois.
    const untilWeather = (WEATHER_SLOT_MS - (state.lastTick % WEATHER_SLOT_MS)) / 1000;
    // Garder les repères de la prévision sur les minutes paires après un changement de météo.
    const step = Math.min(untilSample, left, untilWeather);
    const gardening = produce(state, dex, step, setup, gained);
    advanceDaycare(state, dex, step);
    consume(state, step);
    growGardens(state, dex, step, setup.irrigation, gardening, gained);
    // Un loisir qui ferme ou rouvre change la répartition des places.
    const nowClosed = closedKey(state);
    if (nowClosed !== closed) {
      closed = nowClosed;
      setup.plan = colonyPlan(state, dex);
    }
    live(state, dex, step, setup.plan);
    state.lastTick += step * 1000;
    untilSample -= step;
    if (untilSample <= 1e-9) untilSample = MAX_STEP;
    afterStep?.(state);
    left -= step;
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
