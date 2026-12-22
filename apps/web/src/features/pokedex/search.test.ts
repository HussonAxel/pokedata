import { beforeEach, expect, it, vi } from "vite-plus/test";

import { pokedexSearchSchema } from "./search";

const { getCookie } = vi.hoisted(() => ({ getCookie: vi.fn<() => string | undefined>() }));
// Hors d'une requête, le serveur n'a pas de cookies à lire.
vi.mock("@tanstack/react-start/server", () => ({ getCookie }));
beforeEach(() => getCookie.mockReturnValue(undefined));

it("keeps a valid address", () => {
  expect(pokedexSearchSchema.parse({ gen: "3", type: "fire,flying" })).toMatchObject({
    gen: 3,
    type: "fire,flying",
  });
});

it("falls back instead of failing on a mistyped address", () => {
  for (const gen of [undefined, 0, 99, "abc", null]) {
    expect(pokedexSearchSchema.parse({ gen }).gen).toBe(9);
  }
  expect(pokedexSearchSchema.parse({ type: "a".repeat(60) }).type).toBeUndefined();
});

it("opens on the generation of the game being played", () => {
  // Platine, quatrième génération.
  getCookie.mockReturnValue("9");
  expect(pokedexSearchSchema.parse({}).gen).toBe(4);
  expect(pokedexSearchSchema.parse({ gen: "abc" }).gen).toBe(4);
  expect(pokedexSearchSchema.parse({ gen: 7 }).gen).toBe(7);
});
