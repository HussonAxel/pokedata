import { describe, expect, it } from "vite-plus/test";

import { groupEncounters, type EncounterSlot } from "./encounters";

const slot = (id: number, overrides: Partial<EncounterSlot> = {}): EncounterSlot => ({
  id,
  pokemonId: 50,
  versionId: 33,
  versionGroupId: 20,
  locationId: 1,
  locationIdentifier: "rolling-fields",
  location: "Plaine Verdoyante",
  areaId: 10,
  area: "Plaine Verdoyante",
  method: "En marchant",
  minLevel: 8,
  maxLevel: 10,
  rarity: 80,
  ...overrides,
});

const sun = { valueId: 1, kind: "weather", name: "Soleil" };
const rain = { valueId: 2, kind: "weather", name: "Pluie" };
const night = { valueId: 3, kind: "time", name: "La nuit" };
const day = { valueId: 4, kind: "time", name: "La journée" };
const universe = [sun, rain, night, day].map((value) => ({ ...value, areaId: 10, versionId: 33 }));

describe("groupEncounters", () => {
  it("fusionne les doublons météo en un lieu, sans badge quand toutes les météos conviennent", () => {
    const groups = groupEncounters(
      [slot(1), slot(2, { rarity: 20, minLevel: 60, maxLevel: 60 })],
      [
        { encounterId: 1, ...sun },
        { encounterId: 2, ...rain },
      ],
      universe,
    );

    expect(groups).toEqual([
      expect.objectContaining({ minLevel: 8, maxLevel: 60, rate: 80, conditions: [] }),
    ]);
  });

  it("garde une condition restrictive et additionne les emplacements d'une même combinaison", () => {
    const [group] = groupEncounters(
      [slot(1, { rarity: 10 }), slot(2, { rarity: 5 })],
      [
        { encounterId: 1, ...night },
        { encounterId: 2, ...night },
      ],
      universe,
    );

    expect(group).toMatchObject({ rate: 15, conditions: ["La nuit"] });
  });

  it("nomme les valeurs exclues quand une condition en couvre la plupart", () => {
    const fog = { valueId: 5, kind: "weather", name: "Brouillard" };
    const snow = { valueId: 6, kind: "weather", name: "Neige" };
    const [group] = groupEncounters(
      [slot(1), slot(2), slot(3)],
      [
        { encounterId: 1, ...sun },
        { encounterId: 2, ...rain },
        { encounterId: 3, ...snow },
      ],
      [...universe, ...[fog, snow].map((value) => ({ ...value, areaId: 10, versionId: 33 }))],
    );

    expect(group?.conditions).toEqual(["Sauf Brouillard"]);
  });

  it("sépare versions et méthodes, ignore une condition absente d'un emplacement", () => {
    const groups = groupEncounters(
      [slot(1), slot(2, { versionId: 34 }), slot(3, { method: "Raid Dynamax" }), slot(4)],
      [{ encounterId: 1, ...night }],
      universe,
    );

    expect(groups).toHaveLength(3);
    expect(groups[0]).toMatchObject({ versionId: 33, conditions: [] });
  });
});
