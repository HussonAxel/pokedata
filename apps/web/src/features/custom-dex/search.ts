import { z } from "zod";

import { searchQuerySchema } from "@/lib/text-search";

/** Parties d'une fiche du dex custom : l'identifiant vit dans l'URL, les libellés ici. */
export const CUSTOM_DEX_TABS = [
  ["apercu", "L’essentiel"],
  ["attaques", "Attaques"],
  ["famille", "Évolutions"],
  ["rencontres", "Où le trouver"],
] as const;

export type CustomDexTab = (typeof CUSTOM_DEX_TABS)[number][0];

/**
 * Recherche d'une liste du dex custom, partagée par la liste et ses fiches :
 * ouvrir une fiche ne réinitialise pas la recherche.
 */
export const customDexSearchSchema = z.object({
  q: searchQuerySchema,
  // Une partie inconnue ouvre la fiche en haut au lieu de casser le lien.
  onglet: z
    .enum(CUSTOM_DEX_TABS.map(([id]) => id) as [CustomDexTab, ...CustomDexTab[]])
    .optional()
    .catch(undefined),
});
