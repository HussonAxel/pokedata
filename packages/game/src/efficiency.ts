import { BUILDING_IDS, BUILDINGS, type Building } from "./data";
import { BASE_LEVEL, levelFactor } from "./levels";
import type { Species } from "./types";

export const PRIMARY_AFFINITY = 1;
export const SECONDARY_AFFINITY = 0.8;
export const OFF_TYPE_AFFINITY = 0.3;

/** ×1 si le type principal correspond au bâtiment, ×0,8 pour le secondaire, ×0,3 sinon. */
export function typeAffinity(species: Species, building: Building): number {
  const [primary, secondary] = species.types;
  if (primary && building.types.includes(primary)) return PRIMARY_AFFINITY;
  if (secondary && building.types.includes(secondary)) return SECONDARY_AFFINITY;
  return OFF_TYPE_AFFINITY;
}

/**
 * affinité × (0,6 × stat principale + 0,4 × stat secondaire) / 60 × bonus de niveau.
 * Au niveau 5 (celui des Pokémon de départ), le bonus vaut exactement 1.
 */
export function efficiency(species: Species, building: Building, level = BASE_LEVEL): number {
  const [main, second] = building.stats;
  return (
    ((typeAffinity(species, building) * (0.6 * species.stats[main] + 0.4 * species.stats[second])) /
      60) *
    levelFactor(level)
  );
}

export function bestBuilding(
  species: Species,
  level = BASE_LEVEL,
): { building: Building; value: number } {
  let best = { building: BUILDINGS.orchard, value: -1 };
  for (const id of BUILDING_IDS) {
    const value = efficiency(species, BUILDINGS[id], level);
    if (value > best.value) best = { building: BUILDINGS[id], value };
  }
  return best;
}
