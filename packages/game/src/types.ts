/** Identifiants des 18 types, tels que le catalogue PokéAPI les nomme (`type.identifier`). */
export const POKEMON_TYPES = [
  "normal",
  "fighting",
  "flying",
  "poison",
  "ground",
  "rock",
  "bug",
  "ghost",
  "steel",
  "fire",
  "water",
  "grass",
  "electric",
  "psychic",
  "ice",
  "dragon",
  "dark",
  "fairy",
] as const;

export type PokemonType = (typeof POKEMON_TYPES)[number];

export const TYPE_NAMES: Readonly<Record<PokemonType, string>> = {
  normal: "Normal",
  fighting: "Combat",
  flying: "Vol",
  poison: "Poison",
  ground: "Sol",
  rock: "Roche",
  bug: "Insecte",
  ghost: "Spectre",
  steel: "Acier",
  fire: "Feu",
  water: "Eau",
  grass: "Plante",
  electric: "Électrik",
  psychic: "Psy",
  ice: "Glace",
  dragon: "Dragon",
  dark: "Ténèbres",
  fairy: "Fée",
};

/** Ordre des statistiques de base, celui de `stat.id` dans PokéAPI. */
export const STAT_KEYS = ["hp", "attack", "defense", "spAttack", "spDefense", "speed"] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Readonly<Record<StatKey, number>>;

/** Une espèce du Pokédex national, réduite à ce dont le jeu a besoin. */
export interface Species {
  /** Numéro national, qui est aussi l'identifiant de la variété par défaut. */
  id: number;
  name: string;
  /** Type principal, puis type secondaire éventuel. */
  types: readonly PokemonType[];
  stats: Stats;
  evolvesFrom: number | null;
  generation: number;
  /** Taux de capture officiel, de 3 à 255. */
  captureRate: number;
  /** Légendaire ou fabuleux. */
  legendary: boolean;
  /** Fabuleux (Mew, Célébi…) : son rituel demande toute la région. */
  mythical?: boolean;
  /** Talents par emplacement (identifiants PokéAPI) : premier, second, caché. */
  abilities?: readonly (string | null)[];
  /** Groupes d'œufs (identifiants PokéAPI : « monster », « ditto », « no-eggs »…). */
  eggGroups?: readonly string[];
}

export type Dex = ReadonlyMap<number, Species>;

export function createDex(species: Iterable<Species>): Dex {
  return new Map([...species].map((entry) => [entry.id, entry]));
}
