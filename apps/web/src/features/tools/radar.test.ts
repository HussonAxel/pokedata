import { describe, expect, it } from "vite-plus/test";

import { radarAxes, radarMax, radarPoint, radarPolygon } from "./radar";

describe("radarAxes", () => {
  it("suit l'ordre des jeux, quel que soit celui des données", () => {
    expect(
      radarAxes({
        hp: 1,
        attack: 1,
        defense: 1,
        "special-attack": 1,
        "special-defense": 1,
        speed: 1,
      }),
    ).toEqual(["hp", "attack", "defense", "speed", "special-defense", "special-attack"]);
  });

  it("n'a que cinq axes en génération 1", () => {
    expect(radarAxes({ hp: 1, attack: 1, defense: 1, speed: 1, special: 1 })).toEqual([
      "hp",
      "attack",
      "defense",
      "speed",
      "special",
    ]);
  });
});

describe("radarMax", () => {
  it("contient la plus haute valeur sans jamais descendre sous 100", () => {
    expect(radarMax([])).toBe(100);
    expect(radarMax([45, 60])).toBe(100);
    expect(radarMax([130, 90])).toBe(130);
    expect(radarMax([159, 90])).toBe(160);
    expect(radarMax([255])).toBe(260);
  });
});

describe("radarPoint", () => {
  it("part du haut et tourne dans le sens des aiguilles d'une montre", () => {
    expect(radarPoint(0, 4, 100)).toEqual({ x: 0, y: -100 });
    expect(radarPoint(1, 4, 100)).toEqual({ x: 100, y: 0 });
    expect(radarPoint(2, 4, 100)).toEqual({ x: 0, y: 100 });
    expect(radarPoint(3, 4, 100)).toEqual({ x: -100, y: 0 });
  });
});

describe("radarPolygon", () => {
  it("place chaque sommet à sa propre distance", () => {
    expect(radarPolygon([10, 20, 30, 40])).toBe("0,-10 20,0 0,30 -40,0");
  });
});
