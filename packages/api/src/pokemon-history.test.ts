import { describe, expect, it } from "vite-plus/test";

import { historyChanges, type GenerationSnapshot } from "./pokemon-history";

const normal = { identifier: "normal", name: "Normal" };
const fairy = { identifier: "fairy", name: "Fée" };
const cuteCharm = { identifier: "cute-charm", name: "Joli Sourire", isHidden: false };
const unaware = { identifier: "unaware", name: "Inconscient", isHidden: true };

const snapshot = (
  generationId: number,
  overrides: Partial<GenerationSnapshot> = {},
): GenerationSnapshot => ({
  generationId,
  types: [normal],
  stats: [{ identifier: "attack", baseStat: 70 }],
  abilities: [cuteCharm],
  ...overrides,
});

describe("historyChanges", () => {
  it("ne garde que les générations où quelque chose change", () => {
    expect(
      historyChanges([
        snapshot(4),
        snapshot(5),
        snapshot(6, { types: [fairy] }),
        snapshot(7, { types: [fairy], abilities: [cuteCharm, unaware] }),
      ]),
    ).toEqual([
      { generationId: 6, types: { from: [normal], to: [fairy] }, stats: [], abilities: null },
      {
        generationId: 7,
        types: null,
        stats: [],
        abilities: { from: [cuteCharm], to: [cuteCharm, unaware] },
      },
    ]);
  });

  it("ignore la scission du Spécial et l'apparition des talents, communes à tous", () => {
    expect(
      historyChanges([
        snapshot(1, { stats: [{ identifier: "special", baseStat: 60 }], abilities: [] }),
        snapshot(2, {
          stats: [
            { identifier: "special-attack", baseStat: 95 },
            { identifier: "special-defense", baseStat: 90 },
          ],
          abilities: [],
        }),
        snapshot(3, { stats: [{ identifier: "special-attack", baseStat: 95 }] }),
      ]),
    ).toEqual([]);
  });

  it("ignore l'arrivée des talents cachés en cinquième génération, mais pas un autre talent", () => {
    const magicGuard = { identifier: "magic-guard", name: "Garde Magik", isHidden: false };
    expect(historyChanges([snapshot(4), snapshot(5, { abilities: [cuteCharm, unaware] })])).toEqual(
      [],
    );
    const [change] = historyChanges([
      snapshot(4),
      snapshot(5, { abilities: [cuteCharm, magicGuard, unaware] }),
    ]);
    expect(change?.abilities).toEqual({ from: [cuteCharm], to: [cuteCharm, magicGuard] });
  });

  it("liste chaque statistique modifiée", () => {
    const [change] = historyChanges([
      snapshot(5),
      snapshot(6, { stats: [{ identifier: "attack", baseStat: 75 }] }),
    ]);
    expect(change?.stats).toEqual([{ identifier: "attack", from: 70, to: 75 }]);
  });
});
