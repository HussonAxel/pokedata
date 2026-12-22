import { z } from "zod";

import { generationSearchSchema } from "@/features/pokedex/search";

/** Pokémon choisis dans un outil (`garchomp,dragonite`) : l'adresse suffit à les retrouver. */
export const toolSearchSchema = z.object({
  gen: generationSearchSchema,
  pokemon: z.string().max(500).optional().catch(undefined),
});

/** Entrées choisies, dans l'ordre du choix ; un identifiant inconnu de la génération est ignoré. */
export function selectEntries<T extends { identifier: string }>(
  entries: T[],
  value: string | undefined,
  max: number,
) {
  const byIdentifier = new Map(entries.map((entry) => [entry.identifier, entry]));
  return [...new Set((value ?? "").split(","))]
    .flatMap((identifier) => byIdentifier.get(identifier) ?? [])
    .slice(0, max);
}

/** Valeur du paramètre pour une sélection ; `undefined` quand elle est vide. */
export const formatSelection = (entries: { identifier: string }[]) =>
  entries.map((entry) => entry.identifier).join(",") || undefined;
