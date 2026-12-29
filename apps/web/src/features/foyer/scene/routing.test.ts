import { buildNew, editPaths, newGame, placedById, type GameState } from "@pokedata/game";
import { describe, expect, it } from "vite-plus/test";

import { costGrid, findRoute, isFree } from "./routing";

const NOW = 1_800_000_000_000;

describe("trajets des Pokémon", () => {
  it("contournent un bâtiment", () => {
    const state = newGame(NOW, 1);
    const grid = costGrid(state);
    const { x, y } = placedById(state, "lab")!;
    const route = findRoute(grid, { x: x + 3, y: y - 1 }, { x: x + 3, y: y + 4 });
    expect(route.length).toBeGreaterThan(5);
    expect(route.every((tile) => isFree(grid, tile.x, tile.y))).toBe(true);
    expect(route.at(-1)).toEqual({ x: x + 3, y: y + 4 });
  });

  it("préfèrent un chemin à l'herbe, même un peu plus long", () => {
    let state: GameState = newGame(NOW, 1);
    const from = { x: 14, y: 8 };
    const to = { x: 22, y: 8 };
    const detour = Array.from({ length: 9 }, (_, index) => ({ x: 14 + index, y: 9 }));
    const paved = editPaths(state, detour, "draw");
    if (paved.ok) state = paved.state;
    const route = findRoute(costGrid(state), from, to);
    const onPath = route.filter((tile) => tile.y === 9).length;
    expect(state.domain.paths.length).toBeGreaterThan(5);
    expect(onPath).toBeGreaterThanOrEqual(5);
  });

  it("libèrent un Pokémon enfermé", () => {
    const state = newGame(NOW, 1);
    const { x, y } = placedById(state, "center")!;
    expect(
      findRoute(costGrid(state), { x: x + 1, y: y + 1 }, { x: x - 2, y }).length,
    ).toBeGreaterThan(0);
    expect(buildNew(state, "leafhome", x, y).ok).toBe(false);
  });
});
