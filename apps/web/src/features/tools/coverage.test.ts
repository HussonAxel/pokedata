import { describe, expect, it } from "vite-plus/test";

import { bestMultiplier, resistingAll, typeCoverage } from "@/features/tools/coverage";

const type = (identifier: string, id: number) => ({ id, identifier, name: identifier });
/** Extrait de la table des types : lignes en attaque, colonnes en défense. */
const chart = {
  types: [type("fire", 1), type("water", 2), type("grass", 3)],
  factors: [
    [50, 50, 200],
    [200, 50, 50],
    [50, 200, 50],
  ],
};

describe("bestMultiplier", () => {
  it("garde l'attaque la plus efficace contre un double type", () => {
    expect(bestMultiplier(chart, ["fire", "grass"], ["water", "grass"])).toBe(1);
    expect(bestMultiplier(chart, ["fire"], ["water", "fire"])).toBe(0.25);
  });

  it("vaut zéro sans attaque", () => {
    expect(bestMultiplier(chart, [], ["water"])).toBe(0);
  });
});

describe("typeCoverage", () => {
  it("donne le meilleur résultat contre chaque type", () => {
    expect(typeCoverage(chart, ["fire", "water"]).map((entry) => entry.multiplier)).toEqual([
      2, 0.5, 2,
    ]);
  });
});

describe("resistingAll", () => {
  const entries = [{ types: ["water"] }, { types: ["grass"] }, { types: ["fire", "water"] }];

  it("trouve les Pokémon qu'aucune attaque ne touche normalement", () => {
    expect(resistingAll(chart, ["fire"], entries)).toEqual([entries[0], entries[2]]);
  });

  it("ne conclut rien sans attaque", () => {
    expect(resistingAll(chart, [], entries)).toEqual([]);
  });
});
