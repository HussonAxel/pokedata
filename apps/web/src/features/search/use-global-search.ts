import { useSuspenseQueries } from "@tanstack/react-query";
import { useMemo } from "react";

import { formatDamageClass } from "@/features/encyclopedia/format";
import {
  itemListOptions,
  moveListOptions,
  talentListOptions,
} from "@/features/encyclopedia/queries";
import { formatDexNumber } from "@/features/pokedex/dex-number";
import { pokedexIndexOptions } from "@/features/pokedex/queries";
import { itemSpriteUrl, spriteUrl } from "@/features/pokedex/sprites";
import { matchEntries, type SearchResult } from "@/features/search/match-entries";
import { normalizeSearch, searchText } from "@/lib/text-search";

export const SEARCH_SCOPE = { locale: "fr", generationId: 9 } as const;

/** Les listes interrogées par la recherche, dans un ordre fixe. */
export const searchQueries = () =>
  [
    pokedexIndexOptions(SEARCH_SCOPE),
    talentListOptions(SEARCH_SCOPE),
    moveListOptions(SEARCH_SCOPE),
    itemListOptions(SEARCH_SCOPE),
  ] as const;

export type SearchCategory = "pokemon" | "talents" | "moves" | "items";

/**
 * Le catalogue comparable, par catégorie : les listes sont celles des colonnes de
 * l'encyclopédie, déjà en cache, et une frappe ne coûte aucune requête.
 */
export function useSearchCatalog(): Record<SearchCategory, SearchResult[]> {
  const [pokemon, talents, moves, items] = useSuspenseQueries({
    queries: searchQueries(),
  });

  // Les entrées comparables ne dépendent que des données, pas de la frappe.
  return useMemo(
    () => ({
      pokemon: pokemon.data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        englishName: entry.englishName,
        detail: `N° ${formatDexNumber(entry.dexNumber)}`,
        image: spriteUrl(entry.id),
        text: searchText(entry.name, entry.englishName, formatDexNumber(entry.dexNumber)),
      })),
      talents: talents.data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        englishName: entry.englishName,
        detail: `Génération ${entry.introducedIn}`,
        text: searchText(entry.name, entry.englishName),
      })),
      moves: moves.data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        englishName: entry.englishName,
        detail: formatDamageClass(entry.damageClass),
        image: `/pokemon-types/${entry.type}.svg`,
        text: searchText(entry.name, entry.englishName),
      })),
      items: items.data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        englishName: entry.englishName,
        detail: entry.category ?? undefined,
        image: itemSpriteUrl(entry.identifier),
        text: searchText(entry.name, entry.englishName),
      })),
    }),
    [pokemon.data, talents.data, moves.data, items.data],
  );
}

/** Recherche dans tout le catalogue, côté navigateur. */
export function useGlobalSearch(query: string) {
  const groups = useSearchCatalog();

  return useMemo(() => {
    const needle = normalizeSearch(query);
    if (needle.length < 2) return null;

    return {
      pokemon: matchEntries(groups.pokemon, needle),
      talents: matchEntries(groups.talents, needle),
      moves: matchEntries(groups.moves, needle),
      items: matchEntries(groups.items, needle),
    };
  }, [groups, query]);
}
