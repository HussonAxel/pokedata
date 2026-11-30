import { describe, expect, it } from "vite-plus/test";

import { BUILDINGS } from "./data";
import { efficiency, workerEfficiency } from "./efficiency";
import { REST_SECONDS, restSeconds, workSeconds } from "./fatigue";
import { newGame, newMon } from "./state";
import {
  NATURES,
  abilityFactor,
  abilityOf,
  dayShare,
  isDay,
  natureOf,
  natureStats,
} from "./traits";
import type { Species } from "./types";

const chetiflor: Species = {
  id: 69,
  name: "Chétiflor",
  types: ["grass", "poison"],
  stats: { hp: 50, attack: 75, defense: 35, spAttack: 70, spDefense: 30, speed: 40 },
  evolvesFrom: null,
  generation: 1,
  captureRate: 255,
  legendary: false,
  abilities: ["chlorophyll", null, "gluttony"],
};
const racaillou: Species = {
  ...chetiflor,
  id: 74,
  name: "Racaillou",
  types: ["rock", "ground"],
  stats: { hp: 40, attack: 80, defense: 100, spAttack: 30, spDefense: 30, speed: 20 },
  abilities: ["rock-head", "sturdy", "sand-veil"],
};

/** Une date locale à l'heure donnée, quel que soit le fuseau de la machine. */
const at = (hour: number) => new Date(2026, 10, 30, hour, 0, 0).getTime();

describe("natures", () => {
  it("compte les 25 natures officielles, dont 5 neutres", () => {
    expect(NATURES).toHaveLength(25);
    expect(NATURES.filter((nature) => !nature.plus)).toHaveLength(5);
  });

  it("corrige les stats de 10 % dans un sens et dans l'autre", () => {
    const modest = natureStats(chetiflor.stats, natureOf({ nature: "modest" }));
    expect(modest.spAttack).toBeCloseTo(77, 9);
    expect(modest.attack).toBeCloseTo(67.5, 9);
    expect(natureStats(chetiflor.stats, natureOf({ nature: "hardy" }))).toBe(chetiflor.stats);
  });
});

describe("talents", () => {
  it("suit l'emplacement de l'individu, et retombe sur le premier talent", () => {
    expect(abilityOf({ abilitySlot: 1 }, racaillou)).toBe("sturdy");
    expect(abilityOf({ abilitySlot: 1 }, chetiflor)).toBe("chlorophyll");
    expect(abilityOf({ abilitySlot: 2 }, chetiflor)).toBe("gluttony");
  });

  it("donne Chlorophylle au soleil seulement", () => {
    expect(abilityFactor("chlorophyll", "orchard", 1)).toBeCloseTo(1.3, 9);
    expect(abilityFactor("chlorophyll", "orchard", 0)).toBe(1);
    expect(abilityFactor("chlorophyll", "spring", 1)).toBe(1);
    expect(abilityFactor("truant", "quarry", 1)).toBe(0.5);
  });

  it("combine nature, niveau et talent dans l'efficacité d'un individu", () => {
    const mon = { ...newMon(1, 69), nature: "modest" };
    const base = efficiency(chetiflor, BUILDINGS.orchard);
    const night = workerEfficiency(chetiflor, BUILDINGS.orchard, mon, 0);
    const day = workerEfficiency(chetiflor, BUILDINGS.orchard, mon, 1);
    expect(night).toBeCloseTo(((0.6 * 77 + 0.4 * 50) / 60) * 1, 9);
    expect(night).toBeGreaterThan(base);
    expect(day).toBeCloseTo(night * 1.3, 9);
  });

  it("allonge le travail avec Fermeté et raccourcit la pause avec Matinal", () => {
    const sturdy = { ...newMon(1, 74), abilitySlot: 1 };
    expect(workSeconds(racaillou, sturdy)).toBeCloseTo(workSeconds(racaillou) * 1.3, 9);
    const early = { ...racaillou, abilities: ["early-bird"] };
    expect(restSeconds(early, newMon(2, 74))).toBe(REST_SECONDS / 2);
  });
});

describe("jour et nuit", () => {
  it("fait le jour de 7 h à 19 h", () => {
    expect(isDay(at(6))).toBe(false);
    expect(isDay(at(7))).toBe(true);
    expect(isDay(at(18))).toBe(true);
    expect(isDay(at(19))).toBe(false);
  });

  it("mesure la part de jour sur une période", () => {
    expect(dayShare(at(8), at(10))).toBe(1);
    expect(dayShare(at(20), at(23))).toBe(0);
    expect(dayShare(at(5), at(9))).toBeCloseTo(0.5, 9);
  });
});

describe("individus", () => {
  it("tire natures et talents des Pokémon de départ depuis la graine", () => {
    const a = newGame(0, 99).mons.map((mon) => `${mon.nature}:${mon.abilitySlot}`);
    const b = newGame(0, 99).mons.map((mon) => `${mon.nature}:${mon.abilitySlot}`);
    expect(a).toEqual(b);
    expect(new Set(a).size).toBeGreaterThan(1);
  });
});
