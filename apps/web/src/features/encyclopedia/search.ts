import { z } from "zod";

import { defaultGeneration } from "@/features/played-game/played-game";
import { LAST_ENCOUNTER_GENERATION } from "@/features/pokedex/generation";
import { generationSearchSchema } from "@/features/pokedex/search";
import { searchQuerySchema } from "@/lib/text-search";

/**
 * Recherche d'une liste de l'encyclopédie, partagée par la liste et ses fiches :
 * ouvrir une fiche ne réinitialise pas la recherche.
 */
export const encyclopediaSearchSchema = z.object({
  q: searchQuerySchema,
  gen: generationSearchSchema,
});

export type EncyclopediaSearch = z.infer<typeof encyclopediaSearchSchema>;

const defaultEncounterGeneration = () => Math.min(defaultGeneration(), LAST_ENCOUNTER_GENERATION);

/** Lieux : la source s'arrête avant la dernière génération, l'adresse aussi. */
export const locationSearchSchema = encyclopediaSearchSchema.extend({
  gen: z.coerce
    .number()
    .int()
    .min(1)
    .max(LAST_ENCOUNTER_GENERATION)
    .default(defaultEncounterGeneration)
    .catch(defaultEncounterGeneration),
  // Version consultée sur la fiche ; absente ou étrangère au lieu : la première documentée.
  version: z.coerce.number().int().positive().optional().catch(undefined),
});
