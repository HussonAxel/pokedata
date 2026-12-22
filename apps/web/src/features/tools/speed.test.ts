import { describe, expect, it } from "vite-plus/test";

import { speedProfiles, speedTiers, type Level } from "@/features/tools/speed";

const values = (base: number, generation: number, level: Level) =>
  Object.fromEntries(speedProfiles(base, generation, level).map(({ id, value }) => [id, value]));

describe("speedProfiles", () => {
  it("retrouve les valeurs connues de Voltali (130 de base)", () => {
    expect(values(130, 9, 100)).toEqual({
      min: 238,
      neutral: 296,
      invested: 359,
      max: 394,
      boosted: 591,
      doubled: 788,
    });
    expect(values(130, 9, 50)).toMatchObject({ neutral: 150, invested: 182, max: 200 });
  });

  it("ignore nature et points d'effort avant la troisième génération", () => {
    expect(values(130, 1, 100)).toEqual({ min: 265, max: 358, boosted: 537, doubled: 716 });
  });
});

describe("speedTiers", () => {
  it("regroupe par Vitesse de base, du plus rapide au plus lent", () => {
    const entries = [80, 130, 80].map((speed, id) => ({ id, stats: { speed } }));
    expect(speedTiers(entries).map(({ base, pokemon }) => [base, pokemon.length])).toEqual([
      [130, 1],
      [80, 2],
    ]);
  });
});
