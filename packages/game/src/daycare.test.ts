import { describe, expect, it } from "vite-plus/test";

import {
  EGG_SECONDS,
  HATCH_SECONDS,
  MAX_EGGS,
  baseForm,
  canBreed,
  depositParent,
  hatchEgg,
  withdrawParent,
} from "./daycare";
import { WEEKLY_EVENTS, nextWeekStart, rumorsOf, weekIndex, weeklyEvent } from "./events";
import { assign } from "./actions";
import { advanceInPlace } from "./simulation";
import { startRun } from "./run";
import { newGame, newMon, type GameState } from "./state";
import { createDex, type Species } from "./types";

const sp = (
  id: number,
  name: string,
  eggGroups: string[],
  evolvesFrom: number | null = null,
  captureRate = 190,
  generation = 1,
): Species => ({
  id,
  name,
  types: ["normal"],
  stats: { hp: 50, attack: 50, defense: 50, spAttack: 50, spDefense: 50, speed: 50 },
  evolvesFrom,
  generation,
  captureRate,
  legendary: false,
  eggGroups,
});

const dex = createDex([
  sp(172, "Pichu", ["no-eggs"]),
  sp(25, "Pikachu", ["ground", "fairy"], 172),
  sp(26, "Raichu", ["ground", "fairy"], 25),
  sp(133, "Évoli", ["ground"], null, 45),
  sp(132, "Métamorph", ["ditto"], null, 35),
  sp(129, "Magicarpe", ["water2", "dragon"], null, 255),
  sp(144, "Artikodin", ["no-eggs"], null, 3),
]);
const NOW = 1_800_000_000_000;

function ok<T extends { ok: boolean }>(result: T) {
  if (!result.ok) throw new Error(`Action refusée : ${(result as { error?: string }).error}`);
  return result as Extract<T, { ok: true }>;
}

function withParents(a: number, b: number): GameState {
  const state = newGame(NOW, 4);
  state.mons = [
    { ...newMon(1, a, 20), nature: "modest" },
    { ...newMon(2, b, 20), job: "orchard" },
  ];
  return ok(depositParent(ok(depositParent(state, dex, 1)).state, dex, 2)).state;
}

describe("Pension", () => {
  it("suit les groupes d'œufs, Métamorph compris", () => {
    expect(canBreed(dex.get(26), dex.get(133))).toBe(true);
    expect(canBreed(dex.get(26), dex.get(129))).toBe(false);
    expect(canBreed(dex.get(129), dex.get(132))).toBe(true);
    expect(canBreed(dex.get(132), dex.get(132))).toBe(false);
    expect(canBreed(dex.get(144), dex.get(132))).toBe(false);
  });

  it("remonte la lignée jusqu'au bébé", () => {
    expect(baseForm(dex, 26)?.id).toBe(172);
  });

  it("retire les parents du travail et des expéditions", () => {
    const state = withParents(26, 132);
    expect(state.mons.find((mon) => mon.uid === 2)?.job).toBeNull();
    expect(assign(state, 1, "orchard").ok).toBe(false);
    expect(startRun(state, 1, [1]).ok).toBe(false);
    expect(depositParent(state, dex, 3).ok).toBe(false);
    expect(ok(withdrawParent(state, 1)).state.daycare.parents).toEqual([2]);
  });

  it("pond toutes les 15 minutes, jusqu'à trois œufs, qui éclosent en bébé", () => {
    let state = withParents(26, 132);
    advanceInPlace(state, dex, EGG_SECONDS * 5);
    expect(state.daycare.eggs).toHaveLength(MAX_EGGS);
    const egg = state.daycare.eggs.at(-1)!;
    expect(egg.speciesId).toBe(172);
    expect(hatchEgg(state, dex, egg.id).ok).toBe(egg.hatch === 0);

    const first = state.daycare.eggs[0]!;
    expect(first.hatch).toBe(0);
    const hatched = ok(hatchEgg(state, dex, first.id));
    expect(hatched.mon).toMatchObject({ speciesId: 172, level: 1, abilitySlot: 0 });
    expect(hatched.isNew).toBe(true);
    expect(hatched.state.caught).toContain(172);
    state = hatched.state;
    expect(state.daycare.eggs).toHaveLength(MAX_EGGS - 1);
    expect(HATCH_SECONDS).toBeLessThan(EGG_SECONDS);
  });

  it("ne pond rien sans couple compatible", () => {
    const state = withParents(26, 129);
    advanceInPlace(state, dex, EGG_SECONDS * 3);
    expect(state.daycare.eggs).toHaveLength(0);
  });
});

describe("semaine", () => {
  it("change d'événement chaque lundi", () => {
    const monday = nextWeekStart(NOW);
    expect(new Date(monday).getUTCDay()).toBe(1);
    expect(weekIndex(monday)).toBe(weekIndex(NOW) + 1);
    expect(weeklyEvent(monday).id).not.toBe(weeklyEvent(NOW).id);
    expect(new Set(WEEKLY_EVENTS.map((event) => event.id)).size).toBe(WEEKLY_EVENTS.length);
  });

  it("répand des rumeurs sur des espèces rares, les mêmes toute la semaine", () => {
    const state = newGame(NOW, 1);
    const rumors = rumorsOf(state, dex);
    expect(rumors.length).toBeGreaterThan(0);
    expect(rumors.every((rumor) => rumor.species.captureRate <= 75)).toBe(true);
    expect(rumorsOf({ ...state, lastTick: NOW + 3600_000 }, dex)).toEqual(rumors);
  });
});
