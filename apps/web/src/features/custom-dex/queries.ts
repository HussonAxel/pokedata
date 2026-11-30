import { CATALOG_STALE_TIME } from "@/features/pokedex/queries";
import { orpc } from "@/utils/orpc";

/** Un Pokédex modifié ne change qu'à l'import, comme le catalogue. */
export function customDexListOptions() {
  return orpc.customDex.list.queryOptions({ staleTime: CATALOG_STALE_TIME });
}

export function customDexIndexOptions(slug: string) {
  return orpc.customDex.index.queryOptions({ input: { slug }, staleTime: CATALOG_STALE_TIME });
}

export function customDexPokemonOptions(slug: string, identifier: string) {
  return orpc.customDex.pokemon.queryOptions({
    input: { slug, identifier },
    staleTime: CATALOG_STALE_TIME,
  });
}

export function customDexLocationsOptions(slug: string) {
  return orpc.customDex.locations.queryOptions({ input: { slug }, staleTime: CATALOG_STALE_TIME });
}

export function customDexLocationOptions(slug: string, identifier: string) {
  return orpc.customDex.location.queryOptions({
    input: { slug, identifier },
    staleTime: CATALOG_STALE_TIME,
  });
}
