const SPRITES_URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";

/** Petit sprite de jeu (96 px), lisible dans une liste. */
export const spriteUrl = (pokemonId: number | string) => `${SPRITES_URL}/${pokemonId}.png`;

/** Illustration officielle (475 px), pour mettre un Pokémon en avant. */
export const artworkUrl = (pokemonId: number) =>
  `${SPRITES_URL}/other/official-artwork/${pokemonId}.png`;

/**
 * Démarre le téléchargement d'une image avant son affichage : au survol d'un
 * lien, l'illustration de la fiche est déjà en cache quand celle-ci s'ouvre.
 */
export function preloadImage(src: string) {
  if (typeof window === "undefined") return;
  new Image().src = src;
}

/** Sprite de dos (96 px), pour le Pokémon du joueur en combat. */
export const backSpriteUrl = (pokemonId: number) => `${SPRITES_URL}/back/${pokemonId}.png`;

/** Sprite animé de Pokémon Showdown (GIF), de face ou de dos. */
export const animatedSpriteUrl = (pokemonId: number, back = false, shiny = false) =>
  `${SPRITES_URL}/other/showdown/${back ? "back/" : ""}${shiny ? "shiny/" : ""}${pokemonId}.gif`;

/** Sprite de dos chromatique (96 px). */
export const shinyBackSpriteUrl = (pokemonId: number) =>
  `${SPRITES_URL}/back/shiny/${pokemonId}.png`;

/** Sprite chromatique (96 px). */
export const shinySpriteUrl = (pokemonId: number) => `${SPRITES_URL}/shiny/${pokemonId}.png`;

/** Sprite d'un objet (30 px), par identifiant PokéAPI. */
export const itemSpriteUrl = (identifier: string) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${identifier}.png`;
