import { describe, expect, it } from "vite-plus/test";

import { withoutRedundantForms } from "./catalog-input";

const variety = (identifier: string, speciesIdentifier = identifier) => ({
  identifier,
  speciesIdentifier,
  isDefault: identifier === speciesIdentifier,
});

const identifiers = (rows: ReturnType<typeof variety>[]) =>
  withoutRedundantForms(rows).map((row) => row.identifier);

describe("withoutRedundantForms", () => {
  it("retire une forme dont la variété par défaut est déjà listée", () => {
    expect(identifiers([variety("charizard"), variety("charizard-mega-x", "charizard")])).toEqual([
      "charizard",
    ]);
  });

  it("garde une forme que la variété par défaut n'explique pas", () => {
    expect(identifiers([variety("rotom-wash", "rotom"), variety("blastoise")])).toEqual([
      "rotom-wash",
      "blastoise",
    ]);
  });

  it("garde les formes régionales, qui sont des Pokémon à part", () => {
    expect(identifiers([variety("raichu"), variety("raichu-alola", "raichu")])).toEqual([
      "raichu",
      "raichu-alola",
    ]);
  });
});
