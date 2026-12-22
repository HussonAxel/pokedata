import { describe, expect, it } from "vite-plus/test";

import { VERSION_GROUPS } from "@/features/pokedex/game-version";

import { PLAYABLE_GAMES, cookieValue, parsePlayedGame } from "./played-game";

describe("parsePlayedGame", () => {
  it("rattache un jeu à sa génération", () => {
    expect(parsePlayedGame("9")).toEqual({ id: 9, generation: 4 });
  });

  it("ignore une valeur absente ou fantaisiste", () => {
    for (const value of [undefined, "", "0", "999", "platine"]) {
      expect(parsePlayedGame(value)).toBeNull();
    }
  });
});

describe("cookieValue", () => {
  it("trouve le cookie parmi les autres, sans confondre les noms voisins", () => {
    expect(cookieValue("ma-partie-2=1; ma-partie=20; theme=dark", "ma-partie")).toBe("20");
    expect(cookieValue("theme=dark", "ma-partie")).toBeUndefined();
  });
});

it("ne propose que des jeux qui ont un nom", () => {
  for (const id of PLAYABLE_GAMES.flatMap((entry) => entry.games)) {
    expect(VERSION_GROUPS[id]).toBeDefined();
  }
});
