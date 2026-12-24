import { describe, expect, it } from "vite-plus/test";

import {
  evParts,
  formatEdition,
  formatEvs,
  formatFormatName,
  formatSource,
  parseSpread,
} from "./format";

describe("parseSpread", () => {
  it("traduit la nature et ne garde que les EV investis", () => {
    const { nature, evs } = parseSpread("Jolly:0/252/4/0/0/252");
    expect(nature).toBe("Jovial");
    expect(formatEvs(evs)).toBe("252 Att. / 4 Déf. / 252 Vit.");
    expect(evParts(evs).map(({ stat }) => stat)).toEqual(["attack", "defense", "speed"]);
  });

  it("garde une nature inconnue telle quelle", () => {
    expect(parseSpread("Unknown:4/0/0/0/0/0").nature).toBe("Unknown");
  });
});

describe("formatEvs", () => {
  it("suit l'ordre des statistiques", () => {
    expect(formatEvs({ spe: 252, hp: 4 })).toBe("4 PV / 252 Vit.");
  });
});

describe("formatFormatName", () => {
  it("distingue Pokémon Champions de la génération 9", () => {
    const champions = { id: "gen9championsou", name: "OU", generationId: 9 };
    const showdown = { id: "gen9ou", name: "OU", generationId: 9 };
    expect(formatFormatName(champions)).toBe("Champions OU");
    expect(formatFormatName(champions, true)).toBe("Champions OU");
    expect(formatEdition(champions)).toBe("Champions");
    expect(formatFormatName(showdown)).toBe("OU");
    expect(formatFormatName(showdown, true)).toBe("G9 OU");
    expect(formatEdition(showdown)).toBe("Gen 9");
  });
});

describe("formatSource", () => {
  it("date les statistiques quand le mois est connu", () => {
    expect(formatSource({ battles: 900, period: "2026-11" })).toBe(
      "900 combats · Smogon, novembre 2026",
    );
    expect(formatSource({ battles: 900, period: null })).toBe("900 combats · Smogon");
  });
});
