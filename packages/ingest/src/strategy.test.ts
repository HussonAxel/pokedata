import { describe, expect, it } from "vite-plus/test";

import { setsOf, toIdentifier } from "./strategy";

describe("setsOf", () => {
  const sets = {
    Charizard: {
      "Dragon Dance": { item: "Charizardite X" },
      Wallbreaker: { item: ["Charizardite Y"] },
      Scarf: { item: "Choice Scarf" },
    },
    "Venusaur-Mega": { Tank: { item: "Venusaurite" } },
  };

  it("garde les sets publiés sous le nom exact", () => {
    expect(Object.keys(setsOf("Charizard", {}, sets))).toHaveLength(3);
    expect(Object.keys(setsOf("Venusaur-Mega", {}, sets))).toEqual(["Tank"]);
  });

  it("retrouve ceux d'une Méga-Évolution par sa Méga-Gemme", () => {
    expect(Object.keys(setsOf("Charizard-Mega-X", { "Charizardite X": 1 }, sets))).toEqual([
      "Dragon Dance",
    ]);
    expect(Object.keys(setsOf("Charizard-Mega-Y", { "Charizardite Y": 1 }, sets))).toEqual([
      "Wallbreaker",
    ]);
  });

  it("ne renvoie rien pour un Pokémon sans analyse", () => {
    expect(setsOf("Garchomp-Mega-Z", { Garchompite: 1 }, sets)).toEqual({});
    expect(setsOf("Rillaboom", {}, sets)).toEqual({});
  });
});

describe("toIdentifier", () => {
  it("suit l'orthographe de PokéAPI", () => {
    expect(toIdentifier("King's Rock")).toBe("kings-rock");
    expect(toIdentifier("Meowstic-F-Mega")).toBe("meowstic-female-mega");
  });
});
