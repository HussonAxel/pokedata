import { expect, it } from "vite-plus/test";

import { describeMatchups, describePokemon, describeRole, isHighStat } from "./summary";

const stats = (
  hp: number,
  attack: number,
  defense: number,
  spa: number,
  spd: number,
  speed: number,
) => [
  { identifier: "hp", value: hp },
  { identifier: "attack", value: attack },
  { identifier: "defense", value: defense },
  { identifier: "special-attack", value: spa },
  { identifier: "special-defense", value: spd },
  { identifier: "speed", value: speed },
];

it("résume Carchacrok", () => {
  expect(
    describePokemon(stats(108, 130, 95, 80, 85, 102), [
      { name: "Glace", multiplier: 4 },
      { name: "Dragon", multiplier: 2 },
      { name: "Fée", multiplier: 2 },
      { name: "Feu", multiplier: 0.5 },
      { name: "Électrik", multiplier: 0 },
    ]),
  ).toBe(
    "Attaquant physique rapide et résistant. Craint surtout les attaques Glace (×4), puis Dragon et Fée. Insensible aux attaques Électrik.",
  );
});

it("reconnaît les grands profils", () => {
  // Alakazam, Leuphorie, Steelix, Lokhlass, Chenipan, Mew.
  expect(describeRole(stats(55, 50, 45, 135, 95, 120))).toBe("Attaquant spécial très rapide");
  expect(describeRole(stats(255, 10, 10, 75, 135, 55))).toBe("Défenseur spécial");
  expect(describeRole(stats(75, 85, 200, 55, 65, 30))).toBe("Défenseur physique lent");
  expect(describeRole(stats(130, 85, 80, 85, 95, 60))).toBe("Défenseur solide");
  expect(describeRole(stats(45, 30, 35, 20, 20, 45))).toBe("Pokémon polyvalent fragile");
  expect(describeRole(stats(100, 100, 100, 100, 100, 100))).toBe(
    "Attaquant mixte rapide et résistant",
  );
});

it("lit la statistique « Spécial » de la première génération", () => {
  expect(
    describeRole([
      { identifier: "hp", value: 55 },
      { identifier: "attack", value: 50 },
      { identifier: "defense", value: 45 },
      { identifier: "special", value: 135 },
      { identifier: "speed", value: 120 },
    ]),
  ).toBe("Attaquant spécial très rapide");
});

it("dit quand rien n'est à craindre", () => {
  expect(describeMatchups([{ name: "Normal", multiplier: 0.5 }])).toBe("Aucune faiblesse de type.");
  expect(describeMatchups([{ name: "Combat", multiplier: 2 }])).toBe("Craint les attaques Combat.");
});

it("juge une statistique face aux autres Pokémon", () => {
  expect(isHighStat("defense", 95)).toBe(true);
  expect(isHighStat("attack", 95)).toBe(false);
});
