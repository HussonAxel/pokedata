import { describe, expect, it } from "vite-plus/test";

import { pickFeaturedIndex, utcDayKey } from "./featured-pokemon";

describe("utcDayKey", () => {
  it("produit la même clé sur toute une journée UTC", () => {
    expect(utcDayKey(new Date("2026-12-24T00:00:00Z"))).toBe(20261224);
    expect(utcDayKey(new Date("2026-12-24T23:59:59Z"))).toBe(20261224);
  });
});

describe("pickFeaturedIndex", () => {
  it("renvoie -1 quand le catalogue est vide", () => {
    expect(pickFeaturedIndex(0, new Date("2026-12-24T12:00:00Z"))).toBe(-1);
  });

  it("reste stable toute la journée et change le lendemain", () => {
    const morning = pickFeaturedIndex(1025, new Date("2026-12-24T08:00:00Z"));
    const evening = pickFeaturedIndex(1025, new Date("2026-12-24T22:30:00Z"));
    const nextDay = pickFeaturedIndex(1025, new Date("2026-12-25T08:00:00Z"));

    expect(morning).toBe(evening);
    expect(morning).toBeGreaterThanOrEqual(0);
    expect(morning).toBeLessThan(1025);
    expect(nextDay).not.toBe(morning);
  });

  it("varie les Pokémon quand on avance le décalage", () => {
    const date = new Date("2026-12-24T12:00:00Z");
    const picks = new Set(
      Array.from({ length: 12 }, (_, offset) => pickFeaturedIndex(1025, date, offset)),
    );
    expect(picks.size).toBe(12);
  });
});
