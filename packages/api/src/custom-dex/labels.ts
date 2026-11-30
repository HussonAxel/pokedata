/** Libellés français des valeurs internes des jeux de cinquième génération. */

/** Types dans l'ordre interne du jeu, en identifiants PokéAPI. Fée (17) est un ajout des hacks. */
export const TYPE_IDENTIFIERS = [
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

export const TYPE_NAMES: Record<string, string> = {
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

export const typeIdentifier = (index: number) => TYPE_IDENTIFIERS[index] ?? "normal";

const GROWTH_RATES = ["Moyenne", "Erratique", "Fluctuante", "Parabolique", "Rapide", "Lente"];

export const growthRateName = (index: number) => GROWTH_RATES[index] ?? `Courbe ${index}`;

/** Modes de rencontre d'une table d'apparition, dans l'ordre du fichier. */
export const ENCOUNTER_METHODS: Record<string, string> = {
  grass: "Hautes herbes",
  grass_double: "Herbes sombres (combat duo)",
  grass_rare: "Herbes qui bougent, nuages de poussière, ombres",
  surf: "Surf",
  surf_rare: "Surf en eau agitée",
  fish: "Pêche",
  fish_rare: "Pêche en eau agitée",
};

export const SEASONS: Record<string, string> = {
  spring: "Printemps",
  summer: "Été",
  autumn: "Automne",
  winter: "Hiver",
};

export type EvolutionNames = {
  item: (id: number) => string;
  move: (id: number) => string;
  species: (id: number) => string;
};

/**
 * Condition d'évolution en clair. Les méthodes 1 à 27 sont celles de Noire 2 ;
 * 32 à 45 sont des ajouts de Boundless, déduits des espèces qui les utilisent
 * (Rocabot de jour ou de nuit, Pandespiègle, Mucuscule, Évoli…).
 */
export function evolutionMethod(methodId: number, param: number, names: EvolutionNames): string {
  const level = `Niveau ${param}`;
  switch (methodId) {
    case 1:
      return "Bonheur";
    case 2:
      return "Bonheur, de jour";
    case 3:
      return "Bonheur, de nuit";
    case 4:
      return level;
    case 5:
      return "Échange";
    case 6:
      return `Échange en tenant ${names.item(param)}`;
    case 7:
      return "Échange contre Escargaume ou Carabing";
    case 8:
      return names.item(param);
    case 9:
      return `${level}, Attaque > Défense`;
    case 10:
      return `${level}, Attaque = Défense`;
    case 11:
      return `${level}, Attaque < Défense`;
    case 12:
    case 13:
      return `${level}, selon la personnalité`;
    case 14:
      return level;
    case 15:
      return `${level}, avec une place libre dans l’équipe`;
    case 16:
      return "Beauté au maximum";
    case 17:
      return `${names.item(param)} (mâle)`;
    case 18:
      return `${names.item(param)} (femelle)`;
    case 19:
      return `Niveau supérieur en tenant ${names.item(param)}, de jour`;
    case 20:
      return `Niveau supérieur en tenant ${names.item(param)}, de nuit`;
    case 21:
      return `Niveau supérieur en connaissant ${names.move(param)}`;
    case 22:
      return `Niveau supérieur avec ${names.species(param)} dans l’équipe`;
    case 23:
      return `${level} (mâle)`;
    case 24:
      return `${level} (femelle)`;
    case 25:
      return "Niveau supérieur près d’un champ magnétique";
    case 26:
      return "Niveau supérieur près de la Pierre Mousse";
    case 27:
      return "Niveau supérieur près de la Pierre Glacée";
    case 32:
      return `${level}, de jour`;
    case 33:
      return `${level}, de nuit`;
    case 34:
      return `Niveau ${param & 0xff} avec un Pokémon ${TYPE_NAMES[typeIdentifier(param >> 8)]} dans l’équipe`;
    case 35:
      return `${level}, sous la pluie`;
    case 36:
      return "Bonheur, de jour";
    case 37:
      return "Bonheur, de nuit";
    case 38:
      return `Après ${param.toLocaleString("fr-FR")} pas`;
    case 39:
      return "Bonheur";
    case 41:
    case 44:
      return names.item(param);
    case 42:
      return `Bonheur et une attaque ${TYPE_NAMES[typeIdentifier(param & 0xff)]}`;
    case 45:
      return `Niveau ${param & 0xff}, selon la nature`;
    default:
      return `Condition ${methodId} (${param})`;
  }
}
