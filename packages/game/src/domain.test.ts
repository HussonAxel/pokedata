import { describe, expect, it } from "vite-plus/test";

import { assign, upgrade } from "./actions";
import { buildNew, buyPlot, moveBuilding } from "./construction";
import {
  FOOTPRINTS,
  INITIAL_PLOTS,
  PLOT_H,
  PLOT_W,
  canBuyPlot,
  domainLevel,
  gapBetween,
  maxCopies,
  placedById,
  placementProblem,
  plotIndex,
} from "./domain";
import { productionRate } from "./simulation";
import { isSynergyActive, SYNERGIES, SYNERGY_RANGE } from "./synergies";
import { newGame, newMon, type GameState } from "./state";
import { createDex, type Species } from "./types";

const sp = (id: number, types: Species["types"]): Species => ({
  id,
  name: `#${id}`,
  types,
  stats: { hp: 60, attack: 60, defense: 60, spAttack: 60, spDefense: 60, speed: 60 },
  evolvesFrom: null,
  generation: 1,
  captureRate: 100,
  legendary: false,
});
const dex = createDex([sp(1, ["grass"]), sp(7, ["water"])]);
const NOW = 1_800_000_000_000;

function ok<T extends { ok: boolean }>(result: T) {
  if (!result.ok) throw new Error(`Action refusée : ${(result as { error?: string }).error}`);
  return result as Extract<T, { ok: true }>;
}

const rich = (): GameState => {
  const state = newGame(NOW, 1);
  Object.assign(state.resources, { ore: 9999, fibers: 9999, ingots: 9999, knowledge: 9999 });
  return state;
};

describe("domaine", () => {
  it("place chaque bâtiment d'origine entier dans une parcelle possédée", () => {
    const state = newGame(NOW, 1);
    expect(state.domain.plots).toEqual([...INITIAL_PLOTS]);
    for (const placed of state.domain.placed) {
      expect(placementProblem(state, placed.kind, placed.x, placed.y, placed.id)).toBeNull();
    }
    expect(state.domain.placed).toHaveLength(9);
  });

  it("refuse les chevauchements et les terres non achetées, pas les limites de parcelles", () => {
    const state = newGame(NOW, 1);
    const orchard = placedById(state, "orchard")!;
    // À cheval sur deux parcelles possédées : accepté.
    expect(placementProblem(state, "quarry", PLOT_W * 2 - 1, PLOT_H - 1)).toBeNull();
    expect(placementProblem(state, "quarry", orchard.x, orchard.y)).toBe("overlap");
    expect(placementProblem(state, "quarry", 2, 2)).toBe("outside");
    expect(placementProblem(state, "quarry", PLOT_W + 1, 2)).toBeNull();
  });

  it("déplace un bâtiment avec ses travailleurs", () => {
    let state = newGame(NOW, 1);
    state = ok(moveBuilding(state, "spring", PLOT_W + 1, PLOT_H * 2 + 1)).state;
    expect(placedById(state, "spring")).toMatchObject({ x: PLOT_W + 1, y: PLOT_H * 2 + 1 });
    expect(state.mons.find((mon) => mon.speciesId === 7)?.job).toBe("spring");
    expect(moveBuilding(state, "spring", 0, 0).ok).toBe(false);
  });

  it("vend les parcelles voisines, de plus en plus cher, et fait monter le niveau", () => {
    let state = rich();
    const west = plotIndex(0, 0);
    const far = plotIndex(0, 3);
    expect(canBuyPlot(state, west)).toBe(true);
    expect(canBuyPlot(state, far)).toBe(false);
    expect(buyPlot(state, far).ok).toBe(false);
    const before = state.resources.ore;
    state = ok(buyPlot(state, west)).state;
    const firstPrice = before - state.resources.ore;
    expect(domainLevel(state)).toBe(2);
    const again = state.resources.ore;
    state = ok(buyPlot(state, plotIndex(0, 1))).state;
    expect(again - state.resources.ore).toBeGreaterThan(firstPrice);
    expect(domainLevel(state)).toBe(3);
    expect(placementProblem(state, "quarry", 2, 2)).toBeNull();
  });

  it("n'autorise un deuxième exemplaire qu'au niveau 3, qui travaille et grandit seul", () => {
    let state = rich();
    expect(maxCopies(state)).toBe(1);
    expect(buildNew(state, "orchard", PLOT_W * 2 + 1, PLOT_H * 2 + 1).ok).toBe(false);
    state = ok(buyPlot(state, plotIndex(0, 0))).state;
    state = ok(buyPlot(state, plotIndex(0, 1))).state;
    expect(maxCopies(state)).toBe(2);
    const built = ok(buildNew(state, "orchard", 1, 1));
    state = built.state;
    expect(built.id).toBe("orchard-2");
    expect(state.buildings["orchard-2"]).toBe(1);
    state.mons.push({ ...newMon(50, 1), job: null });
    state = ok(assign(state, 50, "orchard-2")).state;
    expect(productionRate(state, dex, "orchard-2")).toBeGreaterThan(0);
    state = ok(upgrade(state, "orchard-2")).state;
    expect(state.buildings["orchard-2"]).toBe(2);
    expect(state.buildings.orchard).toBe(1);
    expect(FOOTPRINTS.orchard.w).toBeLessThanOrEqual(PLOT_W - 1);
  });

  it("ne fait jouer une synergie qu'à portée", () => {
    let state = newGame(NOW, 1);
    const irrigation = SYNERGIES.find((synergy) => synergy.id === "irrigation")!;
    expect(
      gapBetween(placedById(state, "spring")!, placedById(state, "orchard")!),
    ).toBeLessThanOrEqual(SYNERGY_RANGE);
    expect(isSynergyActive(state, dex, irrigation, "orchard")).toBe(true);
    // La Source part à l'autre bout du domaine : plus d'irrigation.
    state = ok(moveBuilding(state, "spring", PLOT_W * 3 + 1, PLOT_H * 2 + 1)).state;
    expect(isSynergyActive(state, dex, irrigation, "orchard")).toBe(false);
  });
});
