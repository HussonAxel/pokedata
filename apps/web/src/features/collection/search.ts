import { z } from "zod";

import { searchQuerySchema } from "@/lib/text-search";

export const NATIONAL_DEX = "national";

/** La vue ouverte vit dans l'adresse : revenir d'une fiche retrouve le même Pokédex filtré. */
export const collectionSearchSchema = z.object({
  q: searchQuerySchema,
  // Pokédex régional ouvert, ou `national` ; absent, le premier du jeu choisi.
  dex: z.string().max(60).optional().catch(undefined),
  statut: z.enum(["captures", "manquants"]).optional().catch(undefined),
});

export type CollectionSearch = z.infer<typeof collectionSearchSchema>;
