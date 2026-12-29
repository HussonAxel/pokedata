import type { ResourceId } from "./data";
import { levelOf } from "./domain";
import type { GameState } from "./state";
import { STOREHOUSE_CAPACITY } from "./structures";

/*
 * La réserve : chaque ressource récoltée a sa limite. Une réserve pleine arrête la
 * production, sans jamais rien jeter ; le butin et les récompenses passent outre.
 */

const UNLIMITED: ReadonlySet<ResourceId> = new Set(["pokeball", "superball", "candy"]);

export const BASE_CAPACITY = 800;
/** Réserve gagnée à chaque palier du foyer. */
export const RANK_CAPACITY = 150;

/** Place pour chaque ressource récoltée. */
export function capacityOf(state: GameState): number {
  return state.domain.placed.reduce(
    (total, entry) =>
      entry.kind === "storehouse" ? total + STOREHOUSE_CAPACITY * levelOf(state, entry.id) : total,
    BASE_CAPACITY + RANK_CAPACITY * (state.rank - 1),
  );
}

export const isStored = (resource: ResourceId) => !UNLIMITED.has(resource);

/** Limite d'une ressource ; infinie pour les objets fabriqués à l'Atelier. */
export const storageCap = (state: GameState, resource: ResourceId): number =>
  isStored(resource) ? capacityOf(state) : Number.POSITIVE_INFINITY;
