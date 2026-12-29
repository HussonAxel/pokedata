import type { Cost } from "./data";
import type { PokemonType } from "./types";

/*
 * Tout ce qui se construit sans produire : les abris où l'on dort, l'entrepôt, les loisirs
 * et le décor. Ces constructions font le confort des habitants (comfort.ts), qui fait à
 * son tour la vitesse de travail.
 */

export const STRUCTURE_IDS = [
  "garden",
  "cistern",
  "leafhome",
  "stonehome",
  "sandhome",
  "cityhome",
  "storehouse",
  "campfire",
  "playground",
  "bath",
  "flowerbed",
  "hedge",
  "birdhouse",
  "pinwheel",
  "lamp",
  "bench",
  "tree",
  "statue",
  "fountain",
] as const;
export type StructureId = (typeof STRUCTURE_IDS)[number];

export type StructureCategory = "home" | "storage" | "leisure" | "decor" | "farming";
export type LeisureId = "campfire" | "playground" | "bath";

export interface Structure {
  id: StructureId;
  name: string;
  category: StructureCategory;
  description: string;
  size: { w: number; h: number };
  cost: Cost;
  /** Palier du foyer qui la débloque (foyer-ranks.ts). */
  rank: number;
  maxLevel: number;
  /** Abri : types qui s'y sentent chez eux. */
  types?: readonly PokemonType[];
  /** Loisir : ce qu'il consomme par minute, au niveau 1. */
  upkeep?: Cost;
  /** Décor : points de cadre et portée en tuiles. */
  beauty?: { points: number; range: number };
}

const structure = (
  id: StructureId,
  name: string,
  category: StructureCategory,
  [w, h]: [number, number],
  rank: number,
  cost: Cost,
  description: string,
  extra: Partial<Pick<Structure, "maxLevel" | "types" | "upkeep" | "beauty">> = {},
): Structure => ({
  id,
  name,
  category,
  size: { w, h },
  rank,
  cost,
  description,
  maxLevel: 1,
  ...extra,
});

const HOME_COST: Cost = { ore: 25, fibers: 15 };

export const STRUCTURES: Readonly<Record<StructureId, Structure>> = {
  garden: structure(
    "garden",
    "Potager",
    "farming",
    [4, 3],
    1,
    { ore: 8, fibers: 4 },
    "Sème une culture et confie la récolte à un habitant.",
    { maxLevel: 3 },
  ),
  cistern: structure(
    "cistern",
    "Citerne",
    "farming",
    [2, 2],
    2,
    { ore: 30, fibers: 10, ingots: 2 },
    "Récupère la pluie et irrigue les potagers proches.",
    { maxLevel: 3 },
  ),
  leafhome: structure(
    "leafhome",
    "Abri feuillu",
    "home",
    [4, 3],
    1,
    HOME_COST,
    "Un nid de feuilles, pour ceux qui aiment la forêt.",
    { maxLevel: 4, types: ["grass", "bug", "normal", "flying", "fairy"] },
  ),
  stonehome: structure(
    "stonehome",
    "Abri rocheux",
    "home",
    [4, 3],
    1,
    HOME_COST,
    "De la pierre et de l'ombre, pour les plus costauds.",
    { maxLevel: 4, types: ["rock", "fighting", "dragon", "dark", "fire"] },
  ),
  sandhome: structure(
    "sandhome",
    "Abri des dunes",
    "home",
    [4, 3],
    1,
    HOME_COST,
    "Frais et arrondi, pour l'eau, la glace et le sable.",
    { maxLevel: 4, types: ["water", "ice", "ground"] },
  ),
  cityhome: structure(
    "cityhome",
    "Abri de ville",
    "home",
    [4, 3],
    1,
    HOME_COST,
    "Des murs droits et du courant, pour les esprits vifs.",
    { maxLevel: 4, types: ["electric", "psychic", "poison", "ghost", "steel"] },
  ),
  storehouse: structure(
    "storehouse",
    "Entrepôt",
    "storage",
    [4, 3],
    2,
    { ore: 40, fibers: 25 },
    "Agrandit la réserve de chaque ressource, et dessert les bâtiments par les chemins.",
    { maxLevel: 5 },
  ),
  campfire: structure(
    "campfire",
    "Feu de camp",
    "leisure",
    [3, 3],
    1,
    { ore: 12, fibers: 6 },
    "On s'y retrouve pour écouter des histoires.",
    { maxLevel: 3 },
  ),
  playground: structure(
    "playground",
    "Aire de jeux",
    "leisure",
    [5, 3],
    3,
    { ore: 30, fibers: 30, energy: 10 },
    "Un toboggan, un bac à sable, et de quoi se dépenser.",
    { maxLevel: 3, upkeep: { energy: 0.4 } },
  ),
  bath: structure(
    "bath",
    "Bains",
    "leisure",
    [4, 3],
    3,
    { ore: 40, water: 40, ingots: 4 },
    "De l'eau chaude pour souffler après le travail.",
    { maxLevel: 3, upkeep: { water: 1 } },
  ),
  flowerbed: structure(
    "flowerbed",
    "Parterre",
    "decor",
    [1, 1],
    1,
    { berries: 5, water: 5 },
    "Des fleurs des champs.",
    { beauty: { points: 3, range: 5 } },
  ),
  hedge: structure(
    "hedge",
    "Haie fleurie",
    "decor",
    [1, 1],
    1,
    { fibers: 4, water: 6 },
    "Un buisson rond, couvert de fleurs.",
    { beauty: { points: 3, range: 5 } },
  ),
  birdhouse: structure(
    "birdhouse",
    "Nichoir",
    "decor",
    [1, 1],
    2,
    { fibers: 8, ore: 2 },
    "Un petit toit pour les oiseaux de passage.",
    { beauty: { points: 3, range: 6 } },
  ),
  pinwheel: structure(
    "pinwheel",
    "Moulinets",
    "decor",
    [1, 1],
    2,
    { fibers: 6, energy: 2 },
    "Ils tournent dès que le vent se lève.",
    { beauty: { points: 3, range: 6 } },
  ),
  lamp: structure(
    "lamp",
    "Lampadaire",
    "decor",
    [1, 1],
    2,
    { ingots: 1, energy: 4 },
    "Il s'allume à la tombée de la nuit.",
    { beauty: { points: 4, range: 7 } },
  ),
  bench: structure(
    "bench",
    "Banc",
    "decor",
    [2, 1],
    2,
    { fibers: 6, ore: 4 },
    "Pour regarder les autres travailler.",
    { beauty: { points: 3, range: 6 } },
  ),
  tree: structure(
    "tree",
    "Arbre",
    "decor",
    [2, 2],
    3,
    { water: 15, berries: 10 },
    "De l'ombre et un peu de fraîcheur.",
    { beauty: { points: 4, range: 7 } },
  ),
  statue: structure(
    "statue",
    "Statue",
    "decor",
    [2, 2],
    4,
    { ore: 60, ingots: 5 },
    "Elle veille sur la place.",
    { beauty: { points: 6, range: 10 } },
  ),
  fountain: structure(
    "fountain",
    "Fontaine",
    "decor",
    [2, 2],
    4,
    { ore: 60, water: 60, ingots: 6 },
    "Le cœur d'une vraie place de village.",
    { beauty: { points: 8, range: 12 } },
  ),
};

export const isStructure = (kind: string): kind is StructureId => kind in STRUCTURES;

/** Lits d'un abri selon son niveau : tanière, hutte, cottage, maison. */
export const homeBeds = (level: number) => 2 + 2 * level;
/** Lits du dortoir du Centre Pokémon : un toit pour tous, sans confort particulier. */
export const DORM_BEDS = 10;

/** Places d'un loisir selon son niveau. */
export const leisureSeats = (level: number) => 4 + 4 * level;
/** Distance maximale, en tuiles, entre un loisir et le poste ou l'abri de ses habitués. */
export const LEISURE_RANGE = 12;

/** Réserve ajoutée par un entrepôt, pour chaque ressource. */
export const STOREHOUSE_CAPACITY = 500;

/** Agrandir une construction coûte de plus en plus cher. */
export function structureUpgradeCost(kind: StructureId, level: number): Cost {
  const { category } = STRUCTURES[kind];
  if (category === "home") return { ore: 35 * level, fibers: 25 * level, ingots: 5 * level };
  if (category === "storage") return { ore: 50 * level, fibers: 30 * level, ingots: 4 * level };
  if (category === "farming") return { ore: 30 * level, fibers: 15 * level, ingots: 4 * level };
  return { ore: 30 * level, fibers: 30 * level, energy: 15 * level };
}
