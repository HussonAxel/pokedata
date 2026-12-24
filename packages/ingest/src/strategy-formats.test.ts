import { describe, expect, it } from "vite-plus/test";

import { formatSource, publishedFormats, type Format, type MonthIndex } from "./strategy-formats";

const PUBLISHED = [
  "gen4ou",
  "gen9championsbattlestadiumsingles",
  "gen9championsou",
  "gen9championsvgc2026",
  "gen9doublesou",
  "gen9ou",
  "gen9ubers",
  "gen9vgc2025",
  "gen9vgc2026",
];

const format = (id: string): Format => {
  const found = publishedFormats(PUBLISHED).find((entry) => entry.id === id);
  if (!found) throw new Error(`format absent : ${id}`);
  return found;
};

describe("publishedFormats", () => {
  it("range Champions d'abord, puis les tiers et les VGC les plus récents", () => {
    expect(publishedFormats(PUBLISHED).map(({ id }) => id)).toEqual([
      "gen9championsvgc2026",
      "gen9championsbattlestadiumsingles",
      "gen9championsou",
      "gen9ubers",
      "gen9ou",
      "gen9vgc2026",
      "gen9vgc2025",
      "gen4ou",
    ]);
  });

  it("reprend une nouvelle année de VGC sans changer le code", () => {
    expect(publishedFormats(["gen9championsvgc2027"])).toEqual([
      { id: "gen9championsvgc2027", generation: 9, mode: "vgc", name: "VGC 2027" },
    ]);
  });
});

describe("formatSource", () => {
  const months: MonthIndex = {
    gen9championsbssregmc: ["2026-11", 53645],
    gen9championsvgc2026regmb: ["2026-09", 326464],
    gen9championsvgc2026regmc: ["2026-11", 1063949],
    gen9ou: [
      ["2026-11", 12],
      ["2026-07", 10102],
    ],
    gen9oubo3: ["2026-10", 500],
    gen9vgc2026regibo3: ["2026-05", 39401],
    gen9vgc2026regi: ["2026-06", 77135],
  };

  it("retrouve la régulation et le mois par le nombre de combats", () => {
    expect(formatSource(format("gen9championsvgc2026"), 1063949, months)).toEqual({
      period: "2026-11",
      regulation: "M-C",
    });
    expect(formatSource(format("gen9vgc2026"), 77135, months)).toEqual({
      period: "2026-06",
      regulation: "I",
    });
    expect(formatSource(format("gen9vgc2026"), 39401, months)).toEqual({
      period: "2026-05",
      regulation: "I",
    });
    expect(formatSource(format("gen9championsbattlestadiumsingles"), 53645, months)).toEqual({
      period: "2026-11",
      regulation: "M-C",
    });
  });

  it("prend le mois retenu, pas le dernier publié", () => {
    expect(formatSource(format("gen9ou"), 10102, months)).toEqual({
      period: "2026-07",
      regulation: null,
    });
  });

  it("ne devine rien quand aucun mois ne correspond", () => {
    expect(formatSource(format("gen9ou"), 500, months)).toEqual({
      period: null,
      regulation: null,
    });
  });
});
