import { FOOTPRINTS, WORLD_H, WORLD_W, plotAt, type Placed } from "./domain";
import type { GameState } from "./state";

/*
 * Les chemins : des tuiles gratuites, posées à la main. Un bâtiment de production relié
 * par un chemin au Centre Pokémon ou à un entrepôt est « desservi » : ses produits
 * partent plus vite, il produit davantage.
 */

/** Bonus de production d'un bâtiment desservi. */
export const SERVICE_BONUS = 0.1;

export const tileIndex = (x: number, y: number) => y * WORLD_W + x;
export const tileX = (index: number) => index % WORLD_W;
export const tileY = (index: number) => Math.floor(index / WORLD_W);

/** La tuile est-elle sous un bâtiment ? */
export const isBuilt = (state: GameState, x: number, y: number) =>
  state.domain.placed.some((entry) => {
    const { w, h } = FOOTPRINTS[entry.kind];
    return x >= entry.x && x < entry.x + w && y >= entry.y && y < entry.y + h;
  });

/** Un chemin se pose sur une parcelle possédée, là où rien n'est construit. */
export const canPave = (state: GameState, x: number, y: number) =>
  state.domain.plots.includes(plotAt(x, y)) && !isBuilt(state, x, y);

/** Tuiles qui bordent un bâtiment, sans les diagonales. */
export function borderTiles(placed: Placed): number[] {
  const { w, h } = FOOTPRINTS[placed.kind];
  const tiles: number[] = [];
  const add = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < WORLD_W && y < WORLD_H) tiles.push(tileIndex(x, y));
  };
  for (let x = placed.x; x < placed.x + w; x++) {
    add(x, placed.y - 1);
    add(x, placed.y + h);
  }
  for (let y = placed.y; y < placed.y + h; y++) {
    add(placed.x - 1, y);
    add(placed.x + w, y);
  }
  return tiles;
}

/** Tuiles de chemin reliées au Centre Pokémon ou à un entrepôt. */
export function connectedPaths(state: GameState): Set<number> {
  const paths = new Set(state.domain.paths);
  const reached = new Set<number>();
  if (paths.size === 0) return reached;
  const queue = state.domain.placed
    .filter((entry) => entry.kind === "center" || entry.kind === "storehouse")
    .flatMap(borderTiles)
    .filter((tile) => paths.has(tile));
  for (const tile of queue) reached.add(tile);
  while (queue.length > 0) {
    const tile = queue.pop()!;
    const x = tileX(tile);
    const neighbours = [tile - WORLD_W, tile + WORLD_W];
    if (x > 0) neighbours.push(tile - 1);
    if (x < WORLD_W - 1) neighbours.push(tile + 1);
    for (const next of neighbours) {
      if (!paths.has(next) || reached.has(next)) continue;
      reached.add(next);
      queue.push(next);
    }
  }
  return reached;
}

/** Bâtiments desservis par un chemin relié au Centre Pokémon ou à un entrepôt. */
export function servedBuildings(state: GameState): Set<string> {
  const reached = connectedPaths(state);
  if (reached.size === 0) return new Set();
  return new Set(
    state.domain.placed
      .filter((entry) => borderTiles(entry).some((tile) => reached.has(tile)))
      .map((entry) => entry.id),
  );
}
