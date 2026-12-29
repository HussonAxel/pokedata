import type { PokemonType, StatKey } from "./types";

export const RESOURCES = {
  berries: { name: "Baies" },
  water: { name: "Eau" },
  meals: { name: "Repas" },
  ore: { name: "Minerai" },
  ingots: { name: "Lingots" },
  energy: { name: "Énergie" },
  fibers: { name: "Fibres" },
  knowledge: { name: "Savoir" },
  pokeball: { name: "Poké Balls" },
  superball: { name: "Super Balls" },
  candy: { name: "Bonbons" },
} as const;

export type ResourceId = keyof typeof RESOURCES;
export const RESOURCE_IDS = Object.keys(RESOURCES) as ResourceId[];
export type Cost = Partial<Record<ResourceId, number>>;

export type BuildingFamily = "harvest" | "craft" | "logistics" | "mystic";

export interface Building {
  id: BuildingId;
  name: string;
  family: BuildingFamily;
  /** Types qui y travaillent à plein rendement. */
  types: readonly PokemonType[];
  /** Stat principale (60 %) puis stat secondaire (40 %). */
  stats: readonly [StatKey, StatKey];
  produces: ResourceId;
  /** Multiplicateur propre au bâtiment : les produits élaborés sortent plus lentement. */
  pace: number;
  /** Ressources consommées par unité produite. */
  consumes?: Cost;
}

export const BUILDING_IDS = [
  "orchard",
  "spring",
  "quarry",
  "forge",
  "generator",
  "spinnery",
  "lab",
  "kitchen",
] as const;
export type BuildingId = (typeof BUILDING_IDS)[number];

export const BUILDINGS: Readonly<Record<BuildingId, Building>> = {
  orchard: {
    id: "orchard",
    name: "Verger",
    family: "harvest",
    types: ["grass"],
    stats: ["spAttack", "hp"],
    produces: "berries",
    pace: 1,
  },
  spring: {
    id: "spring",
    name: "Source",
    family: "harvest",
    types: ["water", "ice"],
    stats: ["spAttack", "spDefense"],
    produces: "water",
    pace: 1,
  },
  quarry: {
    id: "quarry",
    name: "Carrière",
    family: "harvest",
    types: ["rock", "ground", "steel", "fighting"],
    stats: ["attack", "defense"],
    produces: "ore",
    pace: 1,
  },
  forge: {
    id: "forge",
    name: "Forge",
    family: "craft",
    types: ["fire", "dragon"],
    stats: ["attack", "spAttack"],
    produces: "ingots",
    pace: 0.4,
    consumes: { ore: 2 },
  },
  generator: {
    id: "generator",
    name: "Générateur",
    family: "craft",
    types: ["electric"],
    stats: ["speed", "spAttack"],
    produces: "energy",
    pace: 0.6,
  },
  spinnery: {
    id: "spinnery",
    name: "Filature",
    family: "logistics",
    types: ["bug", "normal", "flying"],
    stats: ["speed", "attack"],
    produces: "fibers",
    pace: 0.8,
  },
  lab: {
    id: "lab",
    name: "Laboratoire",
    family: "mystic",
    types: ["psychic", "fairy", "ghost", "dark", "poison"],
    stats: ["spAttack", "spDefense"],
    produces: "knowledge",
    pace: 0.35,
  },
  kitchen: {
    id: "kitchen",
    name: "Cuisine",
    family: "craft",
    types: ["fairy", "normal"],
    stats: ["spDefense", "hp"],
    produces: "meals",
    pace: 0.15,
    consumes: { berries: 2, water: 1 },
  },
};

/** Ordre de simulation : les matières premières avant ce qui les consomme. */
export const PRODUCTION_ORDER: readonly BuildingId[] = [
  "orchard",
  "spring",
  "quarry",
  "generator",
  "spinnery",
  "lab",
  "kitchen",
  "forge",
];

export type RecipeId = "pokeball" | "superball" | "candy";

export interface Recipe {
  id: RecipeId;
  name: string;
  description: string;
  cost: Cost;
}

export const RECIPES: Readonly<Record<RecipeId, Recipe>> = {
  pokeball: {
    id: "pokeball",
    name: "Poké Ball",
    description: "Permet de lancer une expédition.",
    cost: { berries: 5, ore: 3, fibers: 1 },
  },
  superball: {
    id: "superball",
    name: "Super Ball",
    description: "Double la chance de capture et peut faire apparaître un légendaire.",
    cost: { ingots: 2, fibers: 3, energy: 2 },
  },
  candy: {
    id: "candy",
    name: "Bonbon Évolution",
    description: "Fait évoluer un Pokémon : 1 bonbon pour le premier stade, 2 pour le second.",
    cost: { berries: 8, water: 5, knowledge: 2 },
  },
};

/** Régions d'expédition, une par génération. */
export const REGIONS = [
  "Kanto",
  "Johto",
  "Hoenn",
  "Sinnoh",
  "Unys",
  "Kalos",
  "Alola",
  "Galar",
  "Paldea",
] as const;

/** Unités produites par seconde pour une efficacité de 1 (6 par minute). */
export const BASE_RATE = 0.1;
/** Bonus de production par niveau de bâtiment au-delà du premier. */
export const LEVEL_BONUS = 0.15;
/** Rattrapage hors ligne maximal, en secondes. */
export const OFFLINE_CAP_SECONDS = 8 * 3600;
/** Les espèces pas encore capturées apparaissent ce nombre de fois plus souvent. */
export const NEW_SPECIES_WEIGHT = 3;

export const slotsForLevel = (level: number) => level + 1;
export const levelMultiplier = (level: number) => 1 + LEVEL_BONUS * (level - 1);

export function upgradeCost(level: number): Cost {
  return {
    ore: 12 * level,
    fibers: 6 * level,
    ...(level >= 2 ? { ingots: 3 * (level - 1) } : {}),
  };
}

export function regionUnlockCost(region: number): Cost {
  return { knowledge: 10 * (region - 1), energy: 4 * (region - 1) };
}
