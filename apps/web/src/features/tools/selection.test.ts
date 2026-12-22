import { describe, expect, it } from "vite-plus/test";

import { formatSelection, selectEntries } from "@/features/tools/selection";

const entries = ["garchomp", "dragonite", "pikachu"].map((identifier) => ({ identifier }));

describe("selectEntries", () => {
  it("suit l'ordre du choix, sans doublon ni inconnu", () => {
    const chosen = selectEntries(entries, "pikachu,missingno,garchomp,pikachu", 4);
    expect(formatSelection(chosen)).toBe("pikachu,garchomp");
  });

  it("s'arrête au nombre d'emplacements", () => {
    expect(selectEntries(entries, "pikachu,garchomp,dragonite", 2)).toHaveLength(2);
  });

  it("rend une sélection vide sans paramètre", () => {
    expect(formatSelection(selectEntries(entries, undefined, 4))).toBeUndefined();
  });
});
