import { describe, expect, it } from "vite-plus/test";

import { assign, autoAssign, upgrade } from "./actions";
import { alertsOf } from "./alerts";
import { PET_COOLDOWN_MS, boxMon, inviteMon, petMon, reserveBed, setOrder, setPace } from "./care";
import { depositParent } from "./daycare";
import { startRun, finishRun } from "./run";
import {
  averageMood,
  bedsOf,
  colonyPlan,
  comfortOf,
  driveOf,
  freeBeds,
  moodOf,
  residentsOf,
} from "./comfort";
import { buildNew, demolish, demolishProblem, editPaths, moveBuilding } from "./construction";
import { RESOURCE_IDS } from "./data";
import { WORLD_W, placedById } from "./domain";
import { canRankUp, claimRank } from "./foyer-ranks";
import { SERVICE_BONUS, servedBuildings } from "./paths";
import { advanceInPlace, buildingStatus, catchUp, netRates, productionRate } from "./simulation";
import { migrateSave, newGame, newMon, type GameState } from "./state";
import { capacityOf } from "./storage";
import { DORM_BEDS, STOREHOUSE_CAPACITY } from "./structures";
import { createDex, type PokemonType, type Species } from "./types";
import { WEATHER_SLOT_MS, forecast, weatherAt, weatherSlot } from "./weather";

const sp = (id: number, name: string, types: PokemonType[]): Species => ({
  id,
  name,
  types,
  stats: { hp: 60, attack: 60, defense: 60, spAttack: 60, spDefense: 60, speed: 60 },
  evolvesFrom: null,
  generation: 1,
  captureRate: 45,
  legendary: false,
});
const dex = createDex([
  sp(69, "Chétiflor", ["grass", "poison"]),
  sp(1, "Bulbizarre", ["grass", "poison"]),
  sp(7, "Carapuce", ["water"]),
  sp(74, "Racaillou", ["rock", "ground"]),
  sp(4, "Salamèche", ["fire"]),
  sp(25, "Pikachu", ["electric"]),
  sp(16, "Roucool", ["normal", "flying"]),
  sp(63, "Abra", ["psychic"]),
  sp(43, "Mystherbe", ["grass", "poison"]),
  sp(129, "Magicarpe", ["water"]),
]);

/** Début d'une tranche nuageuse : la météo n'y change rien. */
const CLOUDY = (() => {
  let slot = weatherSlot(1_800_000_000_000);
  while (weatherAt(slot * WEATHER_SLOT_MS).id !== "cloudy") slot++;
  return slot * WEATHER_SLOT_MS;
})();

function ok<T extends { ok: boolean }>(result: T): Extract<T, { ok: true }> {
  if (!result.ok) throw new Error((result as { error?: string }).error);
  return result as Extract<T, { ok: true }>;
}

function rich(rank = 8): GameState {
  const state = newGame(CLOUDY, 1);
  for (const id of RESOURCE_IDS) state.resources[id] = 700;
  state.rank = rank;
  return state;
}

const mon = (state: GameState, uid: number) => state.mons.find((entry) => entry.uid === uid)!;

describe("confort", () => {
  it("part tranquille, puis monte avec un abri à son goût, un loisir et du décor", () => {
    let state = rich();
    const before = comfortOf(state, dex, mon(state, 1));
    expect(before.total).toBe(44);
    expect(moodOf(before.total).id).toBe("calm");
    const orchard = placedById(state, "orchard")!;
    state = ok(buildNew(state, "leafhome", orchard.x - 5, orchard.y)).state;
    state = ok(buildNew(state, "campfire", orchard.x - 5, orchard.y + 4)).state;
    state = ok(buildNew(state, "flowerbed", orchard.x - 1, orchard.y)).state;
    const after = comfortOf(state, dex, mon(state, 1));
    const value = (id: string) => after.needs.find((need) => need.id === id)!.value;
    expect(value("bed")).toBe(25);
    expect(value("leisure")).toBeGreaterThanOrEqual(12);
    expect(value("setting")).toBe(3);
    expect(after.total).toBeGreaterThan(before.total + 20);
  });

  it("ne compte chaque sorte de décor qu'une fois", () => {
    let state = rich();
    const { x, y } = placedById(state, "orchard")!;
    state = ok(buildNew(state, "flowerbed", x - 1, y)).state;
    state = ok(buildNew(state, "flowerbed", x - 1, y + 1)).state;
    const setting = () =>
      comfortOf(state, dex, mon(state, 1)).needs.find((need) => need.id === "setting")!.value;
    expect(setting()).toBe(3);
    state = ok(buildNew(state, "hedge", x - 1, y + 2)).state;
    expect(setting()).toBe(6);
  });

  it("rapproche peu à peu l'humeur du confort, et l'humeur fait la vitesse", () => {
    const state = rich();
    for (const id of ["berries", "water", "meals"] as const) state.resources[id] = 0;
    // Plus personne au travail : plus rien à manger.
    for (const entry of state.mons) entry.job = null;
    advanceInPlace(state, dex, 5 * 60);
    expect(state.supply).toEqual({ meals: 0, berries: 0, water: 0 });
    expect(averageMood(state)).toBeCloseTo(40, 5);
    advanceInPlace(state, dex, 3600);
    expect(averageMood(state)).toBeCloseTo(14, 5);
    expect(driveOf(mon(state, 1))).toBeCloseTo(0.7, 9);
  });

  it("nourrit d'abord avec les repas, puis avec les baies", () => {
    const state = rich();
    for (const entry of state.mons) entry.job = null;
    advanceInPlace(state, dex, 60);
    expect(state.resources.meals).toBeCloseTo(700 - 1, 5);
    expect(state.resources.berries).toBe(700);
    expect(state.supply.meals).toBe(1);
    state.resources.meals = 0;
    advanceInPlace(state, dex, 60);
    expect(state.resources.berries).toBeCloseTo(700 - 2.5, 5);
  });

  it("ferme les bains sans eau", () => {
    let state = rich();
    const { x, y } = placedById(state, "spring")!;
    state = ok(buildNew(state, "bath", x - 5, y)).state;
    expect(colonyPlan(state, dex).closed.size).toBe(0);
    state.resources.water = 0;
    expect([...colonyPlan(state, dex).closed]).toEqual(["bath"]);
  });
});

describe("habitants et PC", () => {
  it("demande un lit pour faire venir quelqu'un", () => {
    let state = rich();
    expect(freeBeds(state)).toBe(DORM_BEDS - 10);
    state.mons.push({ ...newMon(50, 25), boxed: true });
    expect(residentsOf(state)).toHaveLength(10);
    expect(inviteMon(state, 50).ok).toBe(false);
    expect(assign(ok(upgrade(state, "quarry")).state, 50, "quarry").ok).toBe(false);
    state = ok(boxMon(state, 10)).state;
    state = ok(inviteMon(state, 50)).state;
    expect(residentsOf(state).map((entry) => entry.uid)).toContain(50);
    expect(mon(state, 10).job).toBeNull();
  });

  it("agrandit un abri pour gagner des lits, dans la limite du palier", () => {
    let state = rich(2);
    const { x, y } = placedById(state, "orchard")!;
    state = ok(buildNew(state, "leafhome", x - 5, y)).state;
    expect(bedsOf(state)).toBe(DORM_BEDS + 4);
    state = ok(upgrade(state, "leafhome")).state;
    expect(bedsOf(state)).toBe(DORM_BEDS + 6);
    expect(upgrade(state, "leafhome").ok).toBe(false);
  });

  it("réserve avant la répartition automatique et recalcule le confort sans changer la partie de départ", () => {
    const first = ok(buildNew(rich(), "leafhome", 13, 0)).state;
    const state = ok(buildNew(first, "sandhome", 26, 0)).state;
    const trial = ok(reserveBed(state, 3, "leafhome")).state;
    expect(colonyPlan(trial, dex).lodging.get(3)).toEqual({ id: "leafhome", fit: "shared" });
    expect(colonyPlan(state, dex).lodging.get(3)).toEqual({ id: "sandhome", fit: "own" });
    expect(comfortOf(trial, dex, mon(trial, 3)).total).toBeLessThan(
      comfortOf(state, dex, mon(state, 3)).total,
    );
    expect(ok(reserveBed(trial, 3, null)).state).toEqual(state);
    expect(reserveBed(state, 3, "orchard").ok).toBe(false);
    expect(reserveBed(state, 3, "missing").ok).toBe(false);
  });

  it("garde les lits des explorateurs et ne surbooke pas l’abri", () => {
    let state = ok(buildNew(rich(), "leafhome", 13, 0)).state;
    for (const uid of [3, 4, 5, 6]) state = ok(reserveBed(state, uid, "leafhome")).state;
    const away = ok(startRun(state, 1, [3])).state;
    expect(reserveBed(away, 3, null).ok).toBe(false);
    expect(reserveBed(away, 1, "leafhome").ok).toBe(false);
    const plan = colonyPlan(away, dex);
    expect(plan.lodging.has(3)).toBe(false);
    expect([...plan.lodging.values()].filter((bed) => bed.id === "leafhome")).toHaveLength(3);
    expect(colonyPlan(ok(finishRun(away)).state, dex).lodging.get(3)?.id).toBe("leafhome");
    expect(reserveBed(ok(upgrade(away, "leafhome")).state, 1, "leafhome").ok).toBe(true);
    const cleared = ok(demolish(away, "leafhome")).state;
    expect(cleared.mons.every((entry) => entry.home === null)).toBe(true);
  });

  it("libère le lit au PC et à la Pension", () => {
    const state = ok(
      reserveBed(ok(buildNew(rich(), "leafhome", 13, 0)).state, 1, "leafhome"),
    ).state;
    const boxed = ok(boxMon(state, 1)).state;
    expect(mon(boxed, 1).home).toBeNull();
    expect(reserveBed(boxed, 1, "leafhome").ok).toBe(false);
    const parent = ok(depositParent(state, dex, 1)).state;
    expect(mon(parent, 1).home).toBeNull();
    expect(colonyPlan(parent, dex).lodging.get(1)?.fit).toBe("daycare");
  });

  it("accepte une caresse toutes les vingt minutes", () => {
    const state = rich();
    const petted = ok(petMon(state, 1)).state;
    expect(mon(petted, 1).mood).toBe(58);
    expect(mon(petted, 1).bond).toBe(2);
    expect(petMon(petted, 1).ok).toBe(false);
    petted.lastTick += PET_COOLDOWN_MS;
    expect(petMon(petted, 1).ok).toBe(true);
  });
});

describe("réserve et consignes", () => {
  it("arrête la production quand la réserve est pleine, sans rien jeter", () => {
    const state = rich(1);
    state.resources.ore = 5000;
    advanceInPlace(state, dex, 600);
    expect(buildingStatus(state, "quarry")).toBe("full");
    expect(state.resources.ore).toBeLessThanOrEqual(5000);
    expect(state.resources.ore).toBeGreaterThan(4900);
  });

  it("s'agrandit avec un entrepôt", () => {
    const state = rich();
    const { x, y } = placedById(state, "center")!;
    const next = ok(buildNew(state, "storehouse", x + 6, y - 4)).state;
    expect(capacityOf(next)).toBe(capacityOf(state) + STOREHOUSE_CAPACITY);
  });

  it("respecte la pause et la réserve de matières premières", () => {
    let state = rich();
    state = ok(setOrder(state, "forge", { reserve: 690 })).state;
    state.mons = state.mons.filter((entry) => entry.job === "forge");
    state.resources.ingots = 0;
    advanceInPlace(state, dex, 3600);
    expect(state.resources.ore).toBeCloseTo(690, 5);
    expect(state.resources.ingots).toBeCloseTo(5, 5);
    state = ok(setOrder(state, "forge", { paused: true })).state;
    expect(productionRate(state, dex, "forge")).toBe(0);
    expect(buildingStatus(state, "forge")).toBe("paused");
  });

  it("produit plus, mais fatigue plus, à un rythme soutenu", () => {
    const state = rich();
    const intense = ok(setPace(state, "intense")).state;
    expect(productionRate(intense, dex, "orchard")).toBeCloseTo(
      productionRate(state, dex, "orchard") * 1.25,
      9,
    );
    advanceInPlace(state, dex, 600);
    advanceInPlace(intense, dex, 600);
    expect(mon(intense, 1).stamina).toBeLessThan(mon(state, 1).stamina);
    expect(mon(intense, 1).mood).toBeLessThan(mon(state, 1).mood);
  });

  it("sert d'abord les bâtiments prioritaires", () => {
    let state = rich();
    state = ok(setOrder(state, "lab", { priority: 2 })).state;
    const next = ok(autoAssign(state, dex)).state;
    expect(next.mons.filter((entry) => entry.job === "lab")).toHaveLength(2);
    expect(new Set(next.mons.map((entry) => entry.job)).size).toBeGreaterThanOrEqual(7);
  });

  it("compte les bouches à nourrir dans le bilan", () => {
    const state = rich();
    for (const entry of state.mons) entry.job = null;
    state.resources.meals = 0;
    state.supply = { meals: 0, berries: 1, water: 1 };
    const rates = netRates(state, dex);
    expect((rates.berries ?? 0) * 60).toBeCloseTo(-2.5, 6);
    expect((rates.water ?? 0) * 60).toBeCloseTo(-2, 6);
  });
});

describe("chemins", () => {
  const line = (x: number, y: number, length: number) =>
    Array.from({ length }, (_, index) => ({ x: x + index, y }));

  it("desservent un bâtiment relié au Centre Pokémon", () => {
    let state = rich();
    const lab = placedById(state, "lab")!;
    const center = placedById(state, "center")!;
    const y = center.y + 1;
    const from = lab.x + 7;
    const before = productionRate(state, dex, "lab");
    state = ok(editPaths(state, line(from, y, center.x - from), "draw")).state;
    expect(servedBuildings(state).has("lab")).toBe(true);
    expect(productionRate(state, dex, "lab") / before).toBeCloseTo(1 + SERVICE_BONUS, 6);
    state = ok(editPaths(state, [{ x: from + 1, y }], "erase")).state;
    expect(servedBuildings(state).has("lab")).toBe(false);
  });

  it("s'effacent sous un bâtiment et ne se tracent pas dessous", () => {
    let state = rich();
    const { x, y } = placedById(state, "quarry")!;
    state = ok(editPaths(state, line(x - 4, y, 8), "draw")).state;
    expect(state.domain.paths.map((tile) => tile % WORLD_W)).not.toContain(x);
    const count = state.domain.paths.length;
    state = ok(moveBuilding(state, "quarry", x - 4, y)).state;
    expect(state.domain.paths.length).toBeLessThan(count);
  });
});

describe("construction", () => {
  it("attend le bon palier, et rend la moitié du prix à la démolition", () => {
    const state = rich(1);
    const { x, y } = placedById(state, "orchard")!;
    expect(buildNew(state, "fountain", x - 5, y).ok).toBe(false);
    const built = ok(buildNew(state, "leafhome", x - 5, y));
    expect(built.state.resources.ore).toBe(675);
    expect(buildNew(built.state, "leafhome", x - 5, y + 4).ok).toBe(false);
    const { state: after, refund } = ok(demolish(built.state, built.id));
    expect(refund).toEqual({ ore: 12, fibers: 7 });
    expect(after.resources.ore).toBe(687);
    expect(placedById(after, "leafhome")).toBeUndefined();
  });

  it("protège le Centre et le dernier exemplaire d'un bâtiment de production", () => {
    const state = rich();
    expect(demolishProblem(state, "center")).not.toBeNull();
    expect(demolishProblem(state, "orchard")).not.toBeNull();
  });
});

describe("paliers", () => {
  it("s'ouvrent quand tous les objectifs sont atteints", () => {
    let state = rich(1);
    expect(canRankUp(state)).toBe(false);
    expect(claimRank(state).ok).toBe(false);
    const orchard = placedById(state, "orchard")!;
    const spring = placedById(state, "spring")!;
    state = ok(buildNew(state, "leafhome", orchard.x - 5, orchard.y)).state;
    state = ok(buildNew(state, "sandhome", spring.x - 5, spring.y)).state;
    state = ok(buildNew(state, "campfire", orchard.x - 5, orchard.y + 4)).state;
    state = ok(buildNew(state, "flowerbed", orchard.x - 1, orchard.y)).state;
    expect(canRankUp(state)).toBe(true);
    const next = ok(claimRank(state)).state;
    expect(next.rank).toBe(2);
    expect(next.resources.candy).toBe(state.resources.candy + 2);
  });
});

describe("météo", () => {
  it("est la même pour tous, et jamais deux sécheresses de suite", () => {
    const slots = forecast(CLOUDY, 2000);
    expect(slots[0]!.weather.id).toBe("cloudy");
    const ids = slots.map((slot) => slot.weather.id);
    expect(ids.some((id, index) => id === "drought" && ids[index + 1] === "drought")).toBe(false);
    expect(new Set(ids).size).toBe(6);
  });

  it("change la production", () => {
    const state = rich();
    const calm = productionRate(state, dex, "spring");
    const drought = forecast(CLOUDY, 200).find((slot) => slot.weather.id === "drought")!;
    state.lastTick = drought.from;
    expect(productionRate(state, dex, "spring")).toBeLessThan(calm);
  });
});

describe("alertes", () => {
  it("met la faim avant le reste", () => {
    const state = rich();
    for (const id of ["berries", "meals"] as const) state.resources[id] = 0;
    for (const entry of state.mons) entry.job = null;
    advanceInPlace(state, dex, 60);
    const alerts = alertsOf(state, dex);
    expect(alerts[0]).toMatchObject({ id: "hungry", level: "danger" });
    expect(alerts.map((alert) => alert.id)).toContain("empty-orchard");
  });
});

describe("équilibre", () => {
  it("laisse une partie neuve vivre huit heures sans famine", () => {
    const state = newGame(CLOUDY, 7);
    const { state: later } = catchUp(state, dex, CLOUDY + 8 * 3600 * 1000);
    expect(later.supply.berries).toBe(1);
    expect(later.supply.water).toBe(1);
    expect(averageMood(later)).toBeGreaterThan(30);
    expect(later.resources.ore).toBeLessThanOrEqual(capacityOf(later) + 1e-6);
  });
});

describe("sauvegarde", () => {
  it("migre la version 8 : les travailleurs restent, le surplus attend dans le PC", () => {
    const current = newGame(CLOUDY, 3);
    const strip = (entry: object) => {
      const {
        mood: _m,
        bond: _b,
        petAt: _p,
        boxed: _x,
        ...rest
      } = entry as Record<string, unknown>;
      return rest;
    };
    const { meals: _meals, ...resources } = current.resources;
    const { rank: _r, pace: _pa, orders: _o, supply: _s, ...rest } = current;
    const { paths: _paths, ...domain } = current.domain;
    const old = {
      ...rest,
      version: 8,
      resources,
      domain,
      mons: [...current.mons, ...[60, 61, 62].map((uid) => newMon(uid, 25))].map(strip),
    };
    const migrated = migrateSave(structuredClone(old)) as GameState;
    expect(migrated.version).toBe(10);
    expect(migrated.resources.meals).toBe(0);
    expect(migrated.resources.ore).toBe(resources.ore + 80);
    expect(residentsOf(migrated)).toHaveLength(DORM_BEDS);
    expect(migrated.mons.filter((entry) => entry.job).every((entry) => !entry.boxed)).toBe(true);
    expect(migrated.domain.paths).toEqual([]);
    // La partie migrée tourne aussitôt.
    expect(catchUp(migrated, dex, CLOUDY + 3600_000).state.resources.berries).toBeGreaterThan(0);
  });
});
