import { z } from "zod";

import { LATEST_GENERATION } from "@/features/pokedex/search";
import { searchQuerySchema } from "@/lib/text-search";

/**
 * Recherche d'une liste de l'encyclopédie, partagée par la liste et ses fiches :
 * ouvrir une fiche ne réinitialise pas la recherche.
 */
export const encyclopediaSearchSchema = z.object({
  q: searchQuerySchema,
  gen: z.coerce.number().int().min(1).max(LATEST_GENERATION).default(LATEST_GENERATION),
});

export type EncyclopediaSearch = z.infer<typeof encyclopediaSearchSchema>;
