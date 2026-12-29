/**
 * Planche animée d'un Pokémon pour la carte du Foyer, servie par
 * `routes/api/foyer/sprites` : une rangée de face, une rangée de dos, autant d'images dans
 * chacune. La taille d'une case se déduit de celle de la planche.
 */
export const SHEET_FRAMES = 12;
export const SHEET_ROWS = 2;
/** Durée d'une boucle, en millisecondes : toutes les animations battent à la même mesure. */
export const SHEET_LOOP_MS = 1200;

/** À incrémenter quand le format de la planche change : les navigateurs la gardent un an. */
const SHEET_VERSION = 1;

export const sheetUrl = (speciesId: number, shiny: boolean) =>
  `/api/foyer/sprites/${speciesId}${shiny ? "-shiny" : ""}.webp?v=${SHEET_VERSION}`;
