import { z } from "zod";

import { searchQuerySchema } from "@/lib/text-search";

/** Onglets d'une fiche du dex custom : l'identifiant vit dans l'URL, les libellés ici. */
export const CUSTOM_DEX_TABS = [
  ["apercu", "Aperçu"],
  ["attaques", "Attaques"],
  ["famille", "Famille"],
  ["rencontres", "Rencontres"],
] as const;

export type CustomDexTab = (typeof CUSTOM_DEX_TABS)[number][0];

/**
 * Recherche d'une liste du dex custom, partagée par la liste et ses fiches :
 * ouvrir une fiche ne réinitialise pas la recherche.
 */
export const customDexSearchSchema = z.object({
  q: searchQuerySchema,
  // Un onglet inconnu retombe sur l'aperçu au lieu de casser le lien.
  onglet: z
    .enum(CUSTOM_DEX_TABS.map(([id]) => id) as [CustomDexTab, ...CustomDexTab[]])
    .optional()
    .catch(undefined),
});

/** Onglet à conserver d'une fiche à l'autre ; celui d'une autre liste (« Médias ») est ignoré. */
export function keepCustomDexTab(value: string | undefined): CustomDexTab | undefined {
  return CUSTOM_DEX_TABS.find(([id]) => id === value)?.[0];
}
