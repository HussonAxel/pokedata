import { useSuspenseQueries } from "@tanstack/react-query";
import { useMemo } from "react";

import { formatDamageClass } from "@/features/encyclopedia/format";
import {
  berryListOptions,
  itemListOptions,
  moveListOptions,
  talentListOptions,
} from "@/features/encyclopedia/queries";
import { normalizeSearch } from "@/features/encyclopedia/search";
import { formatDexNumber } from "@/features/pokedex/dex-number";
import { pokedexIndexOptions } from "@/features/pokedex/queries";
import { itemSpriteUrl, spriteUrl } from "@/features/pokedex/sprites";

export const SEARCH_SCOPE = { locale: "fr", generationId: 9 } as const;

/** Résultats affichés par catégorie ; le reste se trouve dans la liste dédiée. */
export const RESULTS_PER_GROUP = 8;

/** Les listes interrogées par la recherche, dans un ordre fixe. */
export const searchQueries = () =>
  [
    pokedexIndexOptions(SEARCH_SCOPE),
    talentListOptions(SEARCH_SCOPE),
    moveListOptions(SEARCH_SCOPE),
    itemListOptions(SEARCH_SCOPE),
    berryListOptions(SEARCH_SCOPE),
  ] as const;

export type SearchResult = {
  identifier: string;
  name: string;
  detail?: string;
  /** Visuel de la ligne : sprite de jeu, sprite d'objet ou icône de type. */
  image?: string;
  /** Texte comparé à la recherche, déjà normalisé : nom, et numéro pour les Pokémon. */
  text: string;
};

export type SearchCategory = "pokemon" | "talents" | "moves" | "items" | "berries";

/** Les entrées de `entries` qui contiennent `needle` (déjà normalisé), les `limit` premières. */
export function matchEntries(entries: SearchResult[], needle: string, limit = RESULTS_PER_GROUP) {
  const found = entries.filter((entry) => entry.text.includes(needle));
  // Les noms qui commencent par la recherche passent devant ; le tri est stable.
  found.sort(
    (a, b) =>
      Number(!normalizeSearch(a.name).startsWith(needle)) -
      Number(!normalizeSearch(b.name).startsWith(needle)),
  );
  return { total: found.length, results: found.slice(0, limit) };
}

/**
 * Le catalogue comparable, par catégorie : les listes sont celles des colonnes de
 * l'encyclopédie, déjà en cache, et une frappe ne coûte aucune requête.
 */
export function useSearchCatalog(): Record<SearchCategory, SearchResult[]> {
  const [pokemon, talents, moves, items, berries] = useSuspenseQueries({
    queries: searchQueries(),
  });

  // Les entrées comparables ne dépendent que des données, pas de la frappe.
  return useMemo(
    () => ({
      pokemon: pokemon.data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        detail: `N° ${formatDexNumber(entry.dexNumber)}`,
        image: spriteUrl(entry.id),
        text: normalizeSearch(`${entry.name} ${formatDexNumber(entry.dexNumber)}`),
      })),
      talents: talents.data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        detail: `Génération ${entry.introducedIn}`,
        text: normalizeSearch(entry.name),
      })),
      moves: moves.data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        detail: formatDamageClass(entry.damageClass),
        image: `/pokemon-types/${entry.type}.svg`,
        text: normalizeSearch(entry.name),
      })),
      items: items.data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        detail: entry.category ?? undefined,
        image: itemSpriteUrl(entry.identifier),
        text: normalizeSearch(entry.name),
      })),
      berries: berries.data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        image: itemSpriteUrl(entry.identifier),
        text: normalizeSearch(entry.name),
      })),
    }),
    [pokemon.data, talents.data, moves.data, items.data, berries.data],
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
      berries: matchEntries(groups.berries, needle),
    };
  }, [groups, query]);
}
