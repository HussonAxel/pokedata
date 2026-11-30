import type { Dex, Species } from "./types";

const childrenCache = new WeakMap<Dex, Map<number, Species[]>>();

function childrenIndex(dex: Dex): Map<number, Species[]> {
  let index = childrenCache.get(dex);
  if (!index) {
    index = new Map();
    for (const species of dex.values()) {
      if (species.evolvesFrom === null) continue;
      const siblings = index.get(species.evolvesFrom) ?? [];
      siblings.push(species);
      index.set(species.evolvesFrom, siblings);
    }
    childrenCache.set(dex, index);
  }
  return index;
}

/** Évolutions directes d'une espèce (Évoli en a huit). */
export function evolutionsOf(dex: Dex, speciesId: number): Species[] {
  return childrenIndex(dex).get(speciesId) ?? [];
}

/** Stade dans la lignée : 0 pour une forme de base. */
export function stage(dex: Dex, speciesId: number): number {
  let depth = 0;
  let current = dex.get(speciesId);
  while (current?.evolvesFrom != null && depth < 10) {
    depth += 1;
    current = dex.get(current.evolvesFrom);
  }
  return depth;
}

/** Bonbons nécessaires pour atteindre cette espèce : 1 au premier stade, 2 au second. */
export const evolutionCost = (dex: Dex, targetId: number) => Math.max(1, stage(dex, targetId));
