import { describe, expect, it } from "vite-plus/test";

import { assign, autoAssign, upgrade } from "./actions";
import { alertsOf } from "./alerts";
import { setWorkPlan } from "./care";
import { buildNew, demolish, moveBuilding } from "./construction";
import { OFFLINE_CAP_SECONDS, RESOURCE_IDS } from "./data";
import { placedName } from "./domain";
import {
  CISTERN_CAPACITY,
  waterReserve,
  gardenStatus,
  gardenYield,
  harvest,
  irrigate,
  sow,
  transferWater,
  waterFor,
} from "./garden";
import { stockOutlook } from "./outlook";
import { finishRun, startRun } from "./run";
import { advanceInPlace, catchUp, netRates } from "./simulation";
import { newGame, type GameState } from "./state";
import { capacityOf } from "./storage";
import { createDex } from "./types";
import { forecast } from "./weather";

const slots = forecast(1_800_000_000_000, 200);
const cloudy = slots.find((s) => s.weather.id === "cloudy")!.from;
const dex = createDex([
  {
    id: 69,
    name: "Chétiflor",
    types: ["grass", "poison"],
    stats: { hp: 60, attack: 60, defense: 60, spAttack: 60, spDefense: 60, speed: 60 },
    evolvesFrom: null,
    generation: 1,
    captureRate: 45,
    legendary: false,
  },
]);

function ok<T extends { ok: boolean }>(result: T): Extract<T, { ok: true }> {
  if (!result.ok) throw new Error((result as { error?: string }).error);
  return result as Extract<T, { ok: true }>;
}

function field(staffed = false) {
  const state = newGame(cloudy, 1);
  for (const id of RESOURCE_IDS) state.resources[id] = 500;
  state.rank = 4;
  state.mons = staffed ? state.mons.slice(0, 1) : [];
  const built = ok(buildNew(state, "garden", 13, 0)).state;
  const planted = ok(sow(built, "garden", "berry")).state;
  return staffed ? ok(assign(planted, 1, "garden")).state : planted;
}

const plot = (state: GameState) => state.gardens.garden!;

describe("potagers", () => {
  it("permet une première plantation avec le colis initial et respecte les paliers", () => {
    const state = ok(buildNew(newGame(cloudy, 1), "garden", 13, 0)).state;
    expect(gardenStatus(state, "garden")).toBe("empty");
    expect(sow(state, "garden", "star").ok).toBe(false);
    expect(buildNew(state, "cistern", 17, 0).ok).toBe(false);
    const planted = ok(sow(state, "garden", "berry")).state;
    expect(waterReserve(planted)).toBe(6);
    expect(gardenStatus(planted, "garden")).toBe("stock");
    planted.lastTick = slots.find((s) => s.weather.id === "drought")!.from;
    expect(waterReserve(planted)).toBe(9);
    planted.resources.water = 9;
    expect(gardenStatus(planted, "garden")).toBe("dry");
    expect(alertsOf(planted, dex).some((a) => a.id === "garden-garden")).toBe(true);
    expect(gardenStatus(ok(irrigate(planted, "garden", "open")).state, "garden")).toBe("stock");
  });

  it("attend le joueur, sans gaspiller l’eau, et ne bonifie que la culture suivante", () => {
    let state = field();
    advanceInPlace(state, dex, 90);
    expect(plot(state).growth).toBeCloseTo(0.5);
    state = ok(sow(state, "garden", "squash")).state;
    expect(plot(state).growth).toBeCloseTo(0.5);
    expect(harvest(state, "garden").ok).toBe(false);
    advanceInPlace(state, dex, 600);
    expect(state.resources.water).toBeCloseTo(496);
    expect(gardenStatus(state, "garden")).toBe("ready");
    const result = ok(harvest(state, "garden"));
    expect(result.amount).toBe(12);
    expect(result.state.resources.berries).toBe(512);
    expect(harvest(result.state, "garden").ok).toBe(false);
    expect(plot(result.state)).toMatchObject({
      crop: "squash",
      alternate: "berry",
      growth: 0,
      rotated: true,
    });
    expect(gardenYield(result.state, "garden")).toBe(15);
    state = ok(upgrade(result.state, "garden")).state;
    expect(gardenYield(state, "garden")).toBe(18);
    state = ok(sow(state, "garden", "squash")).state;
    expect(plot(state).alternate).toBeNull();
    advanceInPlace(state, dex, 480);
    const collected = ok(harvest(state, "garden"));
    expect(collected.state.resources.meals).toBe(518);
    expect(gardenYield(collected.state, "garden")).toBe(15);
  });

  it("confie un seul poste de jardinier, le conserve en mode auto et le libère en expédition", () => {
    const state = field(true);
    const other = newGame(cloudy, 1).mons[1]!;
    state.mons.push(other);
    expect(assign(state, other.uid, "garden").ok).toBe(false);
    expect(ok(autoAssign(state, dex)).state.mons[0]?.job).toBe("garden");
    const gains = advanceInPlace(state, dex, 120);
    expect(gains.berries).toBe(12);
    expect(state.mons[0]!.stamina).toBeLessThan(1);
    const away = ok(startRun(state, 1, [1])).state;
    expect(advanceInPlace(away, dex, 240).berries).toBeUndefined();
    expect(gardenStatus(away, "garden")).toBe("ready");
    expect(ok(finishRun(away)).state.mons[0]?.job).toBe("garden");
    const cleared = ok(demolish(away, "garden")).state;
    expect(cleared.gardens).toEqual({});
    expect(ok(finishRun(cleared)).state.mons[0]?.job).toBeNull();
  });

  it("ne perd jamais une récolte qui ne tient pas en entier dans la réserve", () => {
    const state = field(true);
    state.resources.berries = capacityOf(state) - 11;
    advanceInPlace(state, dex, 300);
    expect(gardenStatus(state, "garden")).toBe("full");
    expect(harvest(state, "garden").ok).toBe(false);
    state.resources.berries -= 1;
    expect(advanceInPlace(state, dex, 1).berries).toBe(12);
    expect(state.resources.berries).toBe(capacityOf(state));
    expect(plot(state).growth).toBeLessThan(0.01);
  });
});

describe("eau et météo", () => {
  it("arrose au prorata, garde la réserve convenue et sert les habitants en premier", () => {
    const state = field();
    state.resources.water = 1;
    advanceInPlace(state, dex, 180);
    expect(plot(state).growth).toBeCloseTo(0.25);
    expect(state.resources.water).toBe(0);
    const saved = field(true);
    saved.resources.water = 2.2;
    advanceInPlace(saved, dex, 60);
    expect(saved.resources.water).toBeCloseTo(waterReserve(saved));
    expect(plot(saved).growth).toBeCloseTo(0.25);
    const open = ok(irrigate(field(true), "garden", "open")).state;
    open.resources.water = 0.2;
    advanceInPlace(open, dex, 60);
    expect(open.supply.water).toBe(1);
    expect(plot(open).growth).toBe(0);
    expect(waterFor("berry", "drought")).toBe(6);
  });

  it("vide la citerne la plus proche puis sa voisine, et réévalue la portée après un déplacement", () => {
    let state = ok(buildNew(field(), "cistern", 21, 0)).state;
    const near = ok(buildNew(state, "cistern", 17, 0));
    state = ok(irrigate(near.state, "garden", "rain")).state;
    expect(placedName(state, near.id)).toBe("Citerne 2");
    state.cisterns.cistern = 10;
    state.cisterns[near.id] = 1;
    advanceInPlace(state, dex, 90);
    expect(state.cisterns[near.id]).toBe(0);
    expect(state.cisterns.cistern).toBeCloseTo(9);
    expect(state.resources.water).toBe(500);
    state = ok(moveBuilding(state, "cistern", 43, 0)).state;
    expect(gardenStatus(state, "garden")).toBe("dry");
    state = ok(demolish(state, "cistern")).state;
    expect(state.cisterns.cistern).toBeUndefined();
    expect(placedName(state, near.id)).toBe("Citerne");
  });

  it("respecte les capacités des deux côtés lors des transferts, même en cas de surplus", () => {
    let state = ok(buildNew(field(), "cistern", 17, 0)).state;
    state.cisterns.cistern = CISTERN_CAPACITY - 2;
    const fill = ok(transferWater(state, "cistern", "fill"));
    expect(fill.amount).toBe(2);
    expect(fill.state.resources.water).toBe(498);
    expect(transferWater(fill.state, "cistern", "fill").ok).toBe(false);
    state = fill.state;
    state.resources.water = capacityOf(state) + 1;
    expect(transferWater(state, "cistern", "drain").ok).toBe(false);
    state.resources.water -= 3;
    const drain = ok(transferWater(state, "cistern", "drain"));
    expect(drain.amount).toBe(2);
    expect(drain.state.cisterns.cistern).toBe(CISTERN_CAPACITY - 2);
  });

  it("sépare le temps sec de la pluie au milieu d’un pas hors ligne", () => {
    const rain = slots.find(
      (s, index) => s.weather.id === "rain" && slots[index - 1]?.weather.id === "cloudy",
    )!;
    const state = ok(buildNew(field(), "cistern", 17, 0)).state;
    state.lastTick = rain.from - 30_000;
    const ticks = structuredClone(state);
    advanceInPlace(state, dex, 90);
    for (let i = 0; i < 90; i++) advanceInPlace(ticks, dex, 1);
    expect(plot(state).growth).toBeCloseTo(0.5);
    expect(state.resources.water).toBeCloseTo(500 - 4 / 6);
    expect(state.resources.water).toBeCloseTo(ticks.resources.water);
    expect(state.cisterns.cistern).toBeCloseTo(3);
    expect(state.cisterns.cistern).toBeCloseTo(ticks.cisterns.cistern!);
    advanceInPlace(state, dex, 3600);
    expect(state.cisterns.cistern).toBe(CISTERN_CAPACITY);
  });
});

describe("prévisions du foyer", () => {
  it("rejoue les huit heures du rattrapage sans modifier la partie ni sa graine", () => {
    const state = ok(sow(field(true), "garden", "squash")).state;
    state.lastTick += 57_834;
    const initial = structuredClone(state);
    const forecast = stockOutlook(state, dex);
    const actual = catchUp(state, dex, state.lastTick + OFFLINE_CAP_SECONDS * 1000);
    expect(state).toEqual(initial);
    expect(forecast.samples.at(-1)?.stocks).toEqual(actual.state.resources);
    expect(forecast.summary("berries").produced).toBe(actual.gained.berries);
    for (const h of [2, 4, 6, 8]) {
      expect(forecast.samples.some((s) => s.time === state.lastTick + h * 3600_000)).toBe(true);
    }
    const minute = catchUp(state, dex, state.lastTick + 60_000).state;
    expect(netRates(state, dex).water! * 60).toBeCloseTo(
      minute.resources.water - state.resources.water,
    );
  });

  it("signale les pénuries et essaie une consigne générale sans écraser les choix locaux", () => {
    const state = ok(irrigate(field(true), "garden", "open")).state;
    state.resources.water = 100;
    state.resources.berries = 0;
    state.resources.meals = 0;
    const normal = stockOutlook(state, dex);
    expect(normal.thirsty).not.toBeNull();
    expect(normal.hungry).not.toBeNull();
    const protectedState = ok(setWorkPlan(state, "calm", true)).state;
    expect(gardenStatus(protectedState, "garden")).toBe("dry");
    expect(plot(protectedState).irrigation).toBe("open");
    expect(protectedState.resources).toEqual(state.resources);
    expect(stockOutlook(protectedState, dex).samples[1]!.stocks.water).toBeGreaterThan(
      normal.samples[1]!.stocks.water,
    );
    expect(gardenStatus(ok(setWorkPlan(protectedState, "steady", false)).state, "garden")).toBe(
      "stock",
    );
    const snapshot = structuredClone(state);
    advanceInPlace(protectedState, dex, 120);
    expect(state).toEqual(snapshot);
  });
});
