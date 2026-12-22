import { useSuspenseQuery } from "@tanstack/react-query";

import { pokedexReferenceOptions, pokedexVarietiesOptions } from "@/features/pokedex/queries";
import { selectEntries } from "@/features/tools/selection";

/** Variétés de la génération, et celles que l'adresse sélectionne. */
export function useSelection({ gen, pokemon }: { gen: number; pokemon?: string }, max: number) {
  const scope = { locale: "fr" as const, generationId: gen };
  const { data: varieties } = useSuspenseQuery(pokedexVarietiesOptions(scope));
  const { data: reference } = useSuspenseQuery(pokedexReferenceOptions(scope));

  return {
    entries: varieties.entries,
    members: selectEntries(varieties.entries, pokemon, max),
    generations: reference.generations.map((entry) => entry.id),
  };
}
