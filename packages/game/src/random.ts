import type { GameState } from "./state";

/** mulberry32 : rapide, 32 bits d'état, assez bon pour des tirages de jeu. */
export function nextRandom(state: GameState): number {
  state.seed = (state.seed + 0x6d2b79f5) >>> 0;
  let t = state.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Tirage pondéré ; `weights` doit avoir la longueur de `items` et une somme positive. */
export function weightedPick<T>(state: GameState, items: readonly T[], weights: readonly number[]) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = nextRandom(state) * total;
  for (let index = 0; index < items.length; index++) {
    roll -= weights[index] ?? 0;
    if (roll < 0) return items[index] as T;
  }
  return items.at(-1) as T;
}
