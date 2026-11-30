import { describe, expect, it } from "vite-plus/test";

import { topDuos } from "./strategy-cores";

describe("topDuos", () => {
  it("garde la valeur non coupée et place le plus joué en premier", () => {
    const duos = topDuos([
      { pokemonId: 1, usage: 0.4, teammates: { 2: 0.5, 3: 0.1 } },
      // 2 n'a pas gardé 1 dans ses coéquipiers : seule la valeur de 1 compte.
      { pokemonId: 2, usage: 0.3, teammates: { 3: 0.6 } },
      { pokemonId: 3, usage: 0.2, teammates: { 1: 0.3, 2: 0.2 } },
    ]);

    expect(duos.map(({ members }) => members)).toEqual([
      [1, 2],
      [2, 3],
      [1, 3],
    ]);
    expect(duos[0]?.share).toBeCloseTo(0.2);
    // 2 -> 3 : 0.3 × 0.6 = 0.18, plus que 3 -> 2 : 0.2 × 0.2.
    expect(duos[1]?.share).toBeCloseTo(0.18);
    // 1 -> 3 : 0.04 ; 3 -> 1 : 0.06.
    expect(duos[2]?.share).toBeCloseTo(0.06);
  });

  it("ignore les coéquipiers absents du format", () => {
    expect(topDuos([{ pokemonId: 1, usage: 0.4, teammates: { 99: 0.5 } }])).toEqual([]);
  });
});
