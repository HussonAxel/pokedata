import { expect, it } from "vite-plus/test";

import { pokedexSearchSchema } from "./search";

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
