import { itemCategory } from "@pokedata/db/schema/catalog";
import { isNull, ne, or } from "drizzle-orm";

/** Données présentes dans les fichiers des jeux mais jamais obtenables. */
const UNUSED_CATEGORY = "unused";

/** Objet qu'on peut avoir dans un jeu. Demande une jointure externe sur `itemCategory`. */
export const obtainableItem = or(
  isNull(itemCategory.identifier),
  ne(itemCategory.identifier, UNUSED_CATEGORY),
);
