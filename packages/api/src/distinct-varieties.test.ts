import { describe, expect, it } from "vite-plus/test";

import { distinctVarieties } from "./distinct-varieties";

const variety = (
  identifier: string,
  types: string[],
  speed: number,
  speciesIdentifier: string,
) => ({
  identifier,
  isDefault: identifier === speciesIdentifier,
  speciesIdentifier,
  types,
  stats: { hp: 50, speed },
});

describe("distinctVarieties", () => {
  it("garde une forme qui change de types ou de statistiques", () => {
    const rows = distinctVarieties([
      variety("rotom", ["electric", "ghost"], 91, "rotom"),
      variety("rotom-wash", ["electric", "water"], 86, "rotom"),
      variety("rotom-heat", ["electric", "fire"], 86, "rotom"),
    ]);
    expect(rows.map((row) => row.identifier)).toEqual(["rotom", "rotom-wash", "rotom-heat"]);
  });

  it("confond les formes qui se jouent pareil, sans mêler deux espèces", () => {
    const rows = distinctVarieties([
      variety("pikachu", ["electric"], 90, "pikachu"),
      variety("pikachu-gmax", ["electric"], 90, "pikachu"),
      variety("pikachu-alola-cap", ["electric"], 90, "pikachu"),
      variety("plusle", ["electric"], 90, "plusle"),
    ]);
    expect(rows.map((row) => row.identifier)).toEqual(["pikachu", "plusle"]);
  });
});
