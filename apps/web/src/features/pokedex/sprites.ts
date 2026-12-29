const SPRITES_URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";

/** Petit sprite de jeu (96 px), lisible dans une liste. */
export const spriteUrl = (pokemonId: number | string) => `${SPRITES_URL}/${pokemonId}.png`;

/** Illustration officielle d'origine (475 px, environ 150 Ko) : réservée à la galerie. */
export const artworkUrl = (pokemonId: number, shiny = false) =>
  `${SPRITES_URL}/other/official-artwork/${shiny ? "shiny/" : ""}${pokemonId}.png`;

/**
 * Illustration officielle réduite par le site (`routes/api/illustrations`), quelques Ko.
 * `list` pour une ligne ou une carte, `hero` pour mettre un Pokémon en avant.
 */
export const illustrationUrl = (pokemonId: number, size: "list" | "hero" = "list", shiny = false) =>
  `/api/illustrations/${ILLUSTRATION_SIZES[size]}/${pokemonId}${shiny ? "-shiny" : ""}.webp`;

/** Tailles servies, en pixels : le double de l'affichage, pour les écrans denses. */
export const ILLUSTRATION_SIZES = { list: 160, hero: 448 } as const;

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
export const shinySpriteUrl = (pokemonId: number | string) =>
  `${SPRITES_URL}/shiny/${pokemonId}.png`;

/** Sprite d'un objet (30 px), par identifiant PokéAPI. */
export const itemSpriteUrl = (identifier: string) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${identifier}.png`;

/** Rendu 3D de Pokémon HOME (512 px, fond transparent) : à réduire avant de l'afficher. */
export const homeSpriteUrl = (pokemonId: number | string, shiny = false) =>
  `${SPRITES_URL}/other/home/${shiny ? "shiny/" : ""}${pokemonId}.png`;

type GameSprites = {
  /** Dossier sous `versions/` du dépôt PokeAPI/sprites. */
  path: string;
  ext: "png" | "gif" | "webp";
  shiny: boolean;
  /** Extension des sprites animés (dossier `animated/`), absente sans animation. */
  animated?: "png" | "gif";
  /** Pixel art à agrandir sans lissage (jusqu'à la 5G). */
  pixelated: boolean;
};

const pixel = (path: string, shiny = true, animated?: GameSprites["animated"]): GameSprites => ({
  path,
  ext: "png",
  shiny,
  animated,
  pixelated: true,
});
const modern = (path: string, ext: "png" | "gif" | "webp"): GameSprites => ({
  path,
  ext,
  shiny: true,
  pixelated: false,
});

/**
 * Sprites de chaque jeu (groupe de versions PokéAPI). Soleil/Lune reprend ceux
 * d'Ultra-Soleil/Ultra-Lune, les extensions ceux de leur jeu ; Colosseum, XD et
 * Méga-Dimension n'en ont pas.
 */
export const GAME_SPRITES: Partial<Record<number, GameSprites>> = {
  1: pixel("generation-i/red-blue/transparent", false),
  2: pixel("generation-i/yellow/transparent", false),
  3: pixel("generation-ii/gold/transparent"),
  4: pixel("generation-ii/crystal/transparent"),
  5: pixel("generation-iii/ruby-sapphire"),
  6: pixel("generation-iii/emerald", true, "png"),
  7: pixel("generation-iii/firered-leafgreen"),
  8: pixel("generation-iv/diamond-pearl"),
  9: pixel("generation-iv/platinum", true, "png"),
  10: pixel("generation-iv/heartgold-soulsilver"),
  11: pixel("generation-v/black-white", true, "gif"),
  14: pixel("generation-v/black-white", true, "gif"),
  15: modern("generation-vi/x-y", "png"),
  16: modern("generation-vi/omega-ruby-alpha-sapphire", "png"),
  17: modern("generation-vii/ultra-sun-ultra-moon", "gif"),
  18: modern("generation-vii/ultra-sun-ultra-moon", "gif"),
  19: modern("generation-vii/lets-go-pikachu-lets-go-eevee", "gif"),
  20: modern("generation-viii/sword-shield", "webp"),
  21: modern("generation-viii/sword-shield", "webp"),
  22: modern("generation-viii/sword-shield", "webp"),
  23: modern("generation-viii/brilliant-diamond-shining-pearl", "webp"),
  24: modern("generation-viii/legends-arceus", "webp"),
  25: modern("generation-ix/scarlet-violet", "webp"),
  26: modern("generation-ix/scarlet-violet", "webp"),
  27: modern("generation-ix/scarlet-violet", "webp"),
  28: pixel("generation-i/red-green-japan", false),
  29: pixel("generation-i/red-blue/transparent", false),
  30: modern("generation-ix/legends-za", "webp"),
  32: modern("generation-ix/champions", "webp"),
};

/** Sprite d'un Pokémon tel qu'affiché dans un jeu, fixe ou animé, normal ou chromatique. */
export function gameSpriteUrl(
  sprites: GameSprites,
  pokemonId: number,
  { shiny = false, animated = false } = {},
) {
  const folder = [sprites.path, animated && "animated", shiny && "shiny"].filter(Boolean).join("/");
  const ext = animated && sprites.animated ? sprites.animated : sprites.ext;
  return `${SPRITES_URL}/versions/${folder}/${pokemonId}.${ext}`;
}
