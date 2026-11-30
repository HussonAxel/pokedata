import { describe, expect, it } from "vite-plus/test";

import { createNameMatcher, normalizeName, slugify } from "./names";

const species = createNameMatcher(
  [
    { name: "Nidoran♀", value: 29 },
    { name: "Nidoran♂", value: 32 },
    { name: "Fletchinder", value: 662 },
    { name: "Fletchling", value: 661 },
    { name: "Brute Bonnet", value: 986 },
    { name: "Iron Valiant", value: 1006 },
    { name: "Mr. Mime", value: 122 },
  ].map(({ name, value }) => ({ name, value })),
);

describe("normalizeName", () => {
  it("ignore la casse, les accents et la ponctuation", () => {
    expect(normalizeName("Flabébé")).toBe("flabebe");
    expect(normalizeName("Mr. Mime")).toBe("mrmime");
  });

  it("lit les symboles de genre de la police des jeux", () => {
    expect(normalizeName("Nidoran⑮")).toBe(normalizeName("Nidoran♀"));
    expect(normalizeName("Nidoran⑭")).toBe(normalizeName("Nidoran♂"));
  });
});

describe("createNameMatcher", () => {
  it("retrouve les noms identiques", () => {
    expect(species("Mr. Mime")).toBe(122);
    expect(species("Nidoran⑮")).toBe(29);
  });

  it("complète les noms coupés à dix caractères", () => {
    expect(species("Fletchindr")).toBe(662);
    expect(species("BruteBonnt")).toBe(986);
    expect(species("IronValint")).toBe(1006);
  });

  it("ne devine pas un nom court inconnu", () => {
    expect(species("Fletch")).toBeUndefined();
  });

  it("refuse de choisir entre deux candidats aussi proches", () => {
    const ambiguous = createNameMatcher([
      { name: "Abcdefghij", value: 1 },
      { name: "Abcdefghik", value: 2 },
    ]);
    expect(ambiguous("Abcdefgh")).toBeUndefined();
  });

  it("connaît les anciennes graphies de cinquième génération", () => {
    const moves = createNameMatcher([{ name: "Vise Grip", value: 11 }]);
    expect(moves("ViceGrip")).toBe(11);
  });
});

describe("slugify", () => {
  it("produit un identifiant d'URL", () => {
    expect(slugify("Route 19")).toBe("route-19");
    expect(slugify("Nidoran⑮")).toBe("nidoran-f");
    expect(slugify("Farfetch'd")).toBe("farfetch-d");
  });
});
