import { describe, expect, it } from "vite-plus/test";

import { evParts, formatEvs, parseSpread } from "./format";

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
