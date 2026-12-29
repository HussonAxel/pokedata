import { WORLD_H, WORLD_W } from "@pokedata/game";

/** Côté d'une tuile dans le monde, en pixels au zoom 1. */
export const TILE = 48;
export const px = (tiles: number) => tiles * TILE;
export const WORLD_PX_W = px(WORLD_W);
export const WORLD_PX_H = px(WORLD_H);

/** Ordre d'empilement. Entre SPRITES et GUIDES, chaque objet se range selon ses pieds. */
export const DEPTH = {
  grass: 0,
  terrain: 1,
  shadows: 5,
  selection: 8,
  sprites: 10,
  ghost: 3000,
  guides: 3010,
  night: 3500,
  glow: 3510,
  emotes: 3600,
  labels: 4000,
} as const;

/** Générateur déterministe : le décor sauvage est le même à chaque visite. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
