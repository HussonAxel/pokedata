/**
 * Formats compétitifs à charger et origine de leurs statistiques : tout se déduit des deux
 * index publiés par pkmn/smogon, pour qu'une nouvelle année de VGC arrive sans toucher au code.
 */

const GENERATIONS = [9, 8, 7, 6, 5, 4];
const TIERS = ["Ubers", "OU", "UU", "RU", "NU", "PU", "ZU", "LC"];

/** Préfixe des formats de Pokémon Champions, joué avec les règles de la génération 9. */
const CHAMPIONS = "gen9champions";
const CHAMPIONS_RANKED = `${CHAMPIONS}battlestadiumsingles`;

export type Format = {
  id: string;
  generation: number;
  /** `smogon` : simple ; `vgc` : double officiel. */
  mode: "smogon" | "vgc";
  name: string;
};

/** Formats proposés parmi ceux qui sont publiés, dans l'ordre d'affichage. */
export function publishedFormats(ids: Iterable<string>): Format[] {
  const published = new Set(ids);
  const tiers = (prefix: string, generation: number): Format[] =>
    TIERS.map((name) => ({
      id: `${prefix}${name.toLowerCase()}`,
      generation,
      mode: "smogon" as const,
      name,
    })).filter(({ id }) => published.has(id));
  /** Une entrée par année, la plus récente d'abord. */
  const vgc = (prefix: string, generation: number): Format[] =>
    [...published]
      .flatMap((id) => {
        const year = id.startsWith(`${prefix}vgc`) ? id.slice(prefix.length + 3) : "";
        return /^\d{4}$/.test(year)
          ? [{ id, generation, mode: "vgc" as const, name: `VGC ${year}` }]
          : [];
      })
      .sort((a, b) => b.id.localeCompare(a.id));

  return [
    ...vgc(CHAMPIONS, 9),
    ...(published.has(CHAMPIONS_RANKED)
      ? [{ id: CHAMPIONS_RANKED, generation: 9, mode: "smogon" as const, name: "Classé simple" }]
      : []),
    ...tiers(CHAMPIONS, 9),
    ...GENERATIONS.flatMap((generation) => [
      ...tiers(`gen${generation}`, generation),
      ...vgc(`gen${generation}`, generation),
    ]),
  ];
}

/** Mois (`2026-11`) et nombre de combats. */
type MonthCount = [month: string, battles: number];
/** Par format Smogon : le mois retenu, précédé du dernier mois publié quand il diffère. */
export type MonthIndex = Record<string, MonthCount | [latest: MonthCount, best: MonthCount]>;

const isMonth = (value: MonthIndex[string]): value is MonthCount => typeof value[0] === "string";

/**
 * Mois et régulation des statistiques d'un format. Les fichiers publiés ne portent que l'année
 * (`gen9vgc2026`) alors que Smogon compte par régulation (`gen9vgc2026regi`) : le nombre de
 * combats, identique des deux côtés, dit laquelle a été retenue. `null` si rien ne correspond.
 */
export function formatSource(format: Format, battles: number, months: MonthIndex) {
  const official = format.mode === "vgc" || format.id === CHAMPIONS_RANKED;
  const prefix = format.id.replace(/battlestadiumsingles$/, "bss");

  for (const [id, value] of Object.entries(months)) {
    if (id !== format.id && !(official && id.startsWith(prefix))) continue;
    const match = (isMonth(value) ? [value] : value).find(([, count]) => count === battles);
    if (match) return { period: match[0], regulation: regulationOf(id) };
  }
  return { period: null, regulation: null };
}

/** `gen9vgc2026regi` -> `I`, `gen9championsvgc2026regmc` -> `M-C`. */
function regulationOf(id: string) {
  const letters = /reg(?:ulation)?([a-z]{1,2})(?:bo3)?$/.exec(id)?.[1];
  return letters ? [...letters.toUpperCase()].join("-") : null;
}
