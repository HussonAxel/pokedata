import type { BuildingId } from "./data";
import { gapBetween, placedById, productionKind } from "./domain";
import type { GameState } from "./state";
import type { Dex, PokemonType } from "./types";

/*
 * Synergies : un bâtiment en aide un autre quand il emploie le bon Pokémon. Elles
 * récompensent le placement par type au-delà du simple meilleur poste.
 */

export interface Synergy {
  id: string;
  name: string;
  description: string;
  /** Bâtiment qui rend service. */
  source: BuildingId;
  /** Types requis chez au moins un travailleur de la source ; absent : n'importe lequel. */
  types?: readonly PokemonType[];
  /** Bâtiment qui en profite. */
  target: BuildingId;
  bonus: number;
}

export const SYNERGIES: readonly Synergy[] = [
  {
    id: "irrigation",
    name: "Irrigation",
    description: "Quelqu'un travaille à la Source : le Verger ne manque jamais d'eau.",
    source: "spring",
    target: "orchard",
    bonus: 0.15,
  },
  {
    id: "fertilizer",
    name: "Engrais",
    description: "Un Pokémon Poison au Laboratoire prépare de l'engrais pour le Verger.",
    source: "lab",
    types: ["poison"],
    target: "orchard",
    bonus: 0.2,
  },
  {
    id: "pollination",
    name: "Pollinisation",
    description: "Un Pokémon Insecte à la Filature butine les fleurs du Verger.",
    source: "spinnery",
    types: ["bug"],
    target: "orchard",
    bonus: 0.15,
  },
  {
    id: "tillage",
    name: "Labour",
    description: "Un Pokémon Sol à la Carrière retourne la terre du Verger.",
    source: "quarry",
    types: ["ground"],
    target: "orchard",
    bonus: 0.1,
  },
  {
    id: "blast-furnace",
    name: "Haut-fourneau",
    description: "Un Pokémon Acier à la Carrière trie un minerai plus pur pour la Forge.",
    source: "quarry",
    types: ["steel"],
    target: "forge",
    bonus: 0.2,
  },
  {
    id: "power-forge",
    name: "Soufflerie",
    description: "Le Générateur tourne : les soufflets de la Forge accélèrent.",
    source: "generator",
    target: "forge",
    bonus: 0.1,
  },
  {
    id: "power-spinnery",
    name: "Métiers électriques",
    description: "Le Générateur tourne : les métiers de la Filature accélèrent.",
    source: "generator",
    target: "spinnery",
    bonus: 0.1,
  },
  {
    id: "frost",
    name: "Glacière",
    description: "Un Pokémon Glace à la Source garde les échantillons du Laboratoire au frais.",
    source: "spring",
    types: ["ice"],
    target: "lab",
    bonus: 0.15,
  },
];

/** Distance maximale, en tuiles, entre les bords de deux bâtiments pour qu'ils s'aident. */
export const SYNERGY_RANGE = 8;

/**
 * La synergie joue-t-elle pour ce bâtiment ? Il faut un bâtiment source à portée
 * (SYNERGY_RANGE) avec un travailleur qui convient, même en pause.
 */
export function isSynergyActive(
  state: GameState,
  dex: Dex,
  synergy: Synergy,
  targetId: string = synergy.target,
): boolean {
  const target = placedById(state, targetId);
  return state.domain.placed.some((source) => {
    if (source.kind !== synergy.source) return false;
    if (target && gapBetween(source, target) > SYNERGY_RANGE) return false;
    return state.mons.some((mon) => {
      if (mon.job !== source.id) return false;
      if (!synergy.types) return true;
      const species = dex.get(mon.speciesId);
      return !!species?.types.some((type) => synergy.types!.includes(type));
    });
  });
}

export const synergiesFor = (target: BuildingId) =>
  SYNERGIES.filter((synergy) => synergy.target === target);

/** Multiplicateur de production d'un bâtiment placé : les bonus des synergies actives s'additionnent. */
export function synergyMultiplier(state: GameState, dex: Dex, targetId: string): number {
  const kind = productionKind(state, targetId);
  if (!kind) return 1;
  return synergiesFor(kind).reduce(
    (total, synergy) =>
      isSynergyActive(state, dex, synergy, targetId) ? total + synergy.bonus : total,
    1,
  );
}
