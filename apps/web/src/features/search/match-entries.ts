import { matchesSearch, normalizeSearch } from "@/lib/text-search";

/** Résultats affichés par catégorie ; le reste se trouve dans la liste dédiée. */
const RESULTS_PER_GROUP = 8;

export type SearchResult = {
  identifier: string;
  name: string;
  englishName: string | null;
  detail?: string;
  /** Visuel de la ligne : sprite de jeu, sprite d'objet ou icône de type. */
  image?: string;
  /** Texte comparé à la recherche, déjà normalisé : noms, et numéro pour les Pokémon. */
  text: string;
};

/** Les entrées qui répondent à `needle` (déjà normalisé), les `limit` plus proches d'abord. */
export function matchEntries(entries: SearchResult[], needle: string, limit = RESULTS_PER_GROUP) {
  const found = entries
    .filter((entry) => matchesSearch(entry.text, needle))
    .map((entry) => {
      const name = normalizeSearch(entry.name);
      const englishName = normalizeSearch(entry.englishName ?? "");
      return {
        entry: withMatchedName(entry, name, englishName, needle),
        rank: rankOf(name, englishName, needle),
      };
    });
  // Tri stable : à rang égal, l'ordre de la liste est conservé.
  found.sort((a, b) => a.rank - b.rank);

  return { total: found.length, results: found.slice(0, limit).map(({ entry }) => entry) };
}

/** Le nom exact, puis les noms qui commencent par la recherche (français d'abord), puis le reste. */
function rankOf(name: string, englishName: string, needle: string) {
  if (name === needle || englishName === needle) return 0;
  if (name.startsWith(needle)) return 1;
  if (englishName.startsWith(needle)) return 2;
  return 3;
}

/** Trouvée par son nom anglais, une entrée l'affiche : « Charizard » explique « Dracaufeu ». */
function withMatchedName(
  entry: SearchResult,
  name: string,
  englishName: string,
  needle: string,
): SearchResult {
  const viaEnglish = needle
    .split(" ")
    .some((word) => !name.includes(word) && englishName.includes(word));
  if (!viaEnglish) return entry;

  return { ...entry, detail: [entry.englishName, entry.detail].filter(Boolean).join(" · ") };
}
