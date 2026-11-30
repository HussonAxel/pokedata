import type { StatKey, Species } from "./types";

/** Niveau des Pokémon de départ, et niveau où l'efficacité vaut exactement la formule de base. */
export const BASE_LEVEL = 5;
export const MAX_LEVEL = 100;

/** Courbe « moyenne » des jeux : il faut n³ points d'expérience pour atteindre le niveau n. */
export const xpForLevel = (level: number) => level ** 3;

/** Bonus d'efficacité au foyer : ×1 au niveau 5, ×1,9 au niveau 50, ×2,9 au niveau 100. */
export const levelFactor = (level: number) => 0.9 + level / 50;

/** Stat au niveau donné, avec des IV moyens (15) et sans EV, selon la formule des jeux. */
export function statAtLevel(species: Species, key: StatKey, level: number): number {
  const core = Math.floor(((2 * species.stats[key] + 15) * level) / 100);
  return key === "hp" ? core + level + 10 : core + 5;
}

/** Niveau atteint avec `xp` points, borné à 100. */
export function levelForXp(xp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level += 1;
  return level;
}

export const baseStatTotal = (species: Species) =>
  Object.values(species.stats).reduce((sum, value) => sum + value, 0);
