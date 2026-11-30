import type { PokemonType } from "./types";

/*
 * Table des types à partir de la 6e génération. Seuls les multiplicateurs différents
 * de 1 sont listés, par type attaquant.
 */
const STRONG: Record<PokemonType, PokemonType[]> = {
  normal: [],
  fighting: ["normal", "rock", "steel", "ice", "dark"],
  flying: ["fighting", "bug", "grass"],
  poison: ["grass", "fairy"],
  ground: ["poison", "rock", "steel", "fire", "electric"],
  rock: ["flying", "bug", "fire", "ice"],
  bug: ["grass", "psychic", "dark"],
  ghost: ["ghost", "psychic"],
  steel: ["rock", "ice", "fairy"],
  fire: ["bug", "steel", "grass", "ice"],
  water: ["ground", "rock", "fire"],
  grass: ["ground", "rock", "water"],
  electric: ["flying", "water"],
  psychic: ["fighting", "poison"],
  ice: ["flying", "ground", "grass", "dragon"],
  dragon: ["dragon"],
  dark: ["ghost", "psychic"],
  fairy: ["fighting", "dragon", "dark"],
};

const WEAK: Record<PokemonType, PokemonType[]> = {
  normal: ["rock", "steel"],
  fighting: ["flying", "poison", "bug", "psychic", "fairy"],
  flying: ["rock", "steel", "electric"],
  poison: ["poison", "ground", "rock", "ghost"],
  ground: ["bug", "grass"],
  rock: ["fighting", "ground", "steel"],
  bug: ["fighting", "flying", "poison", "ghost", "steel", "fire", "fairy"],
  ghost: ["dark"],
  steel: ["steel", "fire", "water", "electric"],
  fire: ["rock", "fire", "water", "dragon"],
  water: ["water", "grass", "dragon"],
  grass: ["flying", "poison", "bug", "steel", "fire", "grass", "dragon"],
  electric: ["grass", "electric", "dragon"],
  psychic: ["steel", "psychic"],
  ice: ["steel", "fire", "water", "ice"],
  dragon: ["steel"],
  dark: ["fighting", "dark", "fairy"],
  fairy: ["poison", "steel", "fire"],
};

const IMMUNE: Record<PokemonType, PokemonType[]> = {
  normal: ["ghost"],
  fighting: ["ghost"],
  flying: [],
  poison: ["steel"],
  ground: ["flying"],
  rock: [],
  bug: [],
  ghost: ["normal"],
  steel: [],
  fire: [],
  water: [],
  grass: [],
  electric: ["ground"],
  psychic: ["dark"],
  ice: [],
  dragon: ["fairy"],
  dark: [],
  fairy: [],
};

/** Multiplicateur d'une attaque de type `attack` contre un défenseur (un ou deux types). */
export function effectiveness(attack: PokemonType, defender: readonly PokemonType[]): number {
  return defender.reduce((product, type) => {
    if (IMMUNE[attack].includes(type)) return 0;
    if (STRONG[attack].includes(type)) return product * 2;
    if (WEAK[attack].includes(type)) return product * 0.5;
    return product;
  }, 1);
}

/** Meilleur multiplicateur parmi les types de l'attaquant (il choisit son attaque). */
export function bestEffectiveness(
  attacker: readonly PokemonType[],
  defender: readonly PokemonType[],
): number {
  return Math.max(...attacker.map((type) => effectiveness(type, defender)));
}
