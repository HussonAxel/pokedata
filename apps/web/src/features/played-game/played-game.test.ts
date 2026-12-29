// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { VERSION_GROUPS } from "@/features/pokedex/game-version";

import {
  PLAYABLE_GAMES,
  cookieValue,
  parsePlayedGame,
  usePlayedGame,
  writePlayedGame,
} from "./played-game";

afterEach(() => {
  cleanup();
  writePlayedGame(null);
});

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

it("synchronise tous les lecteurs de « Ma partie » quand le jeu change", () => {
  const { result } = renderHook(() => usePlayedGame());
  expect(result.current).toBeNull();

  act(() => writePlayedGame(6));
  expect(result.current).toEqual({ id: 6, generation: 3 });

  act(() => writePlayedGame(null));
  expect(result.current).toBeNull();
});
