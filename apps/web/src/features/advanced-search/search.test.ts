import { describe, expect, it } from "vite-plus/test";

import {
  filterVarieties,
  parseMoves,
  parseStatRanges,
  sortVarieties,
  withStatRange,
} from "@/features/advanced-search/search";

const stats = (speed: number, attack: number) => ({ hp: 100, attack, speed });
const entries = [
  { id: 1, types: ["water"], stats: stats(90, 60) },
  { id: 2, types: ["water", "ice"], stats: stats(110, 50) },
  { id: 3, types: ["fire"], stats: stats(130, 120) },
];
const all = { types: [], ranges: [], ids: null };
const ids = (rows: { id: number }[]) => rows.map((row) => row.id);

describe("parseStatRanges", () => {
  it("lit une borne ou deux, y compris pour une statistique composée", () => {
    expect(parseStatRanges("special-attack_100-,hp_60-90,total_-600")).toEqual([
      { stat: "special-attack", min: 100, max: null },
      { stat: "hp", min: 60, max: 90 },
      { stat: "total", min: null, max: 600 },
    ]);
  });

  it("ignore ce qui n'est pas lisible", () => {
    expect(parseStatRanges("charisme_10-,speed_-,speed,speed_abc-,,hp_12345-")).toEqual([]);
    expect(parseStatRanges(undefined)).toEqual([]);
  });
});

describe("withStatRange", () => {
  it("remplace la borne de la même statistique et garde les autres", () => {
    expect(withStatRange("speed_100-,hp_60-", { stat: "speed", min: 90, max: 120 })).toBe(
      "hp_60-,speed_90-120",
    );
  });

  it("retire le critère quand il ne limite plus rien", () => {
    expect(withStatRange("speed_100-", { stat: "speed", min: null, max: null })).toBeUndefined();
  });

  it("accepte une borne à zéro", () => {
    expect(withStatRange(undefined, { stat: "speed", min: 0, max: null })).toBe("speed_0-");
  });
});

describe("parseMoves", () => {
  it("garde quatre attaques distinctes et bien formées", () => {
    expect(parseMoves("surf,surf,Éclair,ice-beam,toxic,rest,sleep-talk")).toEqual([
      "surf",
      "ice-beam",
      "toxic",
      "rest",
    ]);
  });
});

describe("filterVarieties", () => {
  it("croise types, statistiques et variétés retenues par le serveur", () => {
    expect(ids(filterVarieties(entries, all))).toEqual([1, 2, 3]);
    expect(ids(filterVarieties(entries, { ...all, types: ["water", "ice"] }))).toEqual([2]);
    expect(
      ids(filterVarieties(entries, { ...all, ranges: parseStatRanges("speed_100-,total_-300") })),
    ).toEqual([2]);
    expect(ids(filterVarieties(entries, { ...all, ids: new Set([1, 3]) }))).toEqual([1, 3]);
  });

  it("ne retient rien pour une statistique absente de la génération", () => {
    expect(filterVarieties(entries, { ...all, ranges: parseStatRanges("special_1-") })).toEqual([]);
  });
});

describe("sortVarieties", () => {
  it("trie de la plus haute valeur à la plus basse, sans toucher à la liste", () => {
    expect(ids(sortVarieties(entries, "speed"))).toEqual([3, 2, 1]);
    expect(ids(sortVarieties(entries, undefined))).toEqual([1, 2, 3]);
    expect(ids(entries)).toEqual([1, 2, 3]);
  });
});
