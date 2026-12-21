import { describe, expect, it } from "vite-plus/test";

import { detailInput, withoutRedundantForms } from "./catalog-input";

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

describe("detailInput", () => {
  const parse = (identifier: string) => detailInput.parse({ identifier }).identifier;

  it("garde un identifiant du catalogue", () => {
    expect(parse("raichu-alola")).toBe("raichu-alola");
  });

  it("rend introuvable un identifiant mal formé, sans erreur", () => {
    expect(parse("a".repeat(81))).toBe("");
    expect(parse("pikachu\0")).toBe("");
    expect(parse("Pikachu !")).toBe("");
  });
});
