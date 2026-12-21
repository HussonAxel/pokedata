import { describe, expect, it } from "vite-plus/test";

import { matchesSearch, normalizeSearch, searchQuerySchema, searchText } from "./text-search";

const finds = (query: string, ...names: string[]) =>
  matchesSearch(searchText(...names), normalizeSearch(query));

describe("normalizeSearch", () => {
  it("ignores case, accents and surrounding spaces", () => {
    expect(normalizeSearch("  Électrik ")).toBe("electrik");
    expect(normalizeSearch("Œil Composé")).toBe("oeil compose");
  });
});

describe("matchesSearch", () => {
  it("ignores apostrophes, hyphens and other punctuation", () => {
    expect(finds("coup d'jus", "Coup d’Jus")).toBe(true);
    expect(finds("vive attaque", "Vive-Attaque")).toBe(true);
    expect(finds("vive-attaque", "Vive-Attaque")).toBe(true);
    expect(finds("m mime", "M. Mime")).toBe(true);
  });

  it("finds every word, in any order", () => {
    expect(finds("raichu alola", "Raichu d’Alola")).toBe(true);
    expect(finds("alola raichu", "Raichu d’Alola")).toBe(true);
    expect(finds("raichu galar", "Raichu d’Alola")).toBe(false);
  });

  it("finds the English name and the number", () => {
    expect(finds("charizard", "Dracaufeu", "Charizard", "0006")).toBe(true);
    expect(finds("#6", "Dracaufeu", "Charizard", "0006")).toBe(true);
  });

  it("accepts everything when the query is empty", () => {
    expect(finds(" ", "Dracaufeu")).toBe(true);
  });
});

describe("searchQuerySchema", () => {
  it("keeps the trailing space typed before a second word", () => {
    expect(searchQuerySchema.parse("vive ")).toBe("vive ");
  });

  it("accepts what the router parses out of a hand-written link", () => {
    expect(searchQuerySchema.parse(25)).toBe("25");
    expect(searchQuerySchema.parse(["a"])).toBeUndefined();
    expect(searchQuerySchema.parse(undefined)).toBeUndefined();
  });

  it("cuts a long query instead of failing", () => {
    expect(searchQuerySchema.parse("a".repeat(80))).toHaveLength(50);
  });
});
