import { z } from "zod";

import { generationSearchSchema } from "@/features/pokedex/search";

/** Attaques demandées ensemble : les quatre d'un même Pokémon. */
export const MAX_MOVES = 4;

/** Statistiques qu'on peut borner, `total` compris ; `special` n'existe qu'en génération 1. */
export const STAT_IDENTIFIERS = [
  "hp",
  "attack",
  "defense",
  "special",
  "special-attack",
  "special-defense",
  "speed",
  "total",
] as const;

export type StatIdentifier = (typeof STAT_IDENTIFIERS)[number];

export const isStatIdentifier = (value: string): value is StatIdentifier =>
  STAT_IDENTIFIERS.some((entry) => entry === value);

/** Bornes incluses ; `null` : pas de limite de ce côté. */
export type StatRange = { stat: StatIdentifier; min: number | null; max: number | null };

const identifierSchema = z
  .string()
  .regex(/^[a-z0-9-]{1,80}$/)
  .optional()
  .catch(undefined);

/** Tous les critères vivent dans l'URL : une recherche se partage et se retrouve. */
export const advancedSearchSchema = z.object({
  gen: generationSearchSchema,
  // Un ou deux types, séparés par une virgule : voir `parseTypes`.
  type: z.string().max(40).optional().catch(undefined),
  talent: identifierSchema,
  // Identifiants séparés par une virgule : voir `parseMoves`.
  attaques: z.string().max(330).optional().catch(undefined),
  // `speed_100-,hp_60-90` : voir `parseStatRanges`.
  stats: z.string().max(200).optional().catch(undefined),
  tri: z.enum(STAT_IDENTIFIERS).optional().catch(undefined),
});

export type AdvancedSearch = z.infer<typeof advancedSearchSchema>;

export function parseMoves(value: string | undefined) {
  const moves = (value ?? "").split(",").filter((entry) => /^[a-z0-9-]{1,80}$/.test(entry));
  return [...new Set(moves)].slice(0, MAX_MOVES);
}

const bound = (digits: string | undefined) => (digits ? Number(digits) : null);

/** Lit `speed_100-,hp_60-90` ; ce qui n'est pas une borne lisible est ignoré. */
export function parseStatRanges(value: string | undefined): StatRange[] {
  return (value ?? "").split(",").flatMap((entry) => {
    const [, stat, min, max] = /^([a-z-]+)_(\d{0,4})-(\d{0,4})$/.exec(entry) ?? [];
    return stat && isStatIdentifier(stat) && (min || max)
      ? [{ stat, min: bound(min), max: bound(max) }]
      : [];
  });
}

/** Remplace la borne d'une statistique ; `undefined` quand plus rien n'est borné. */
export function withStatRange(value: string | undefined, range: StatRange) {
  const others = parseStatRanges(value).filter((entry) => entry.stat !== range.stat);
  const kept = range.min === null && range.max === null ? others : [...others, range];
  return kept.length
    ? kept.map(({ stat, min, max }) => `${stat}_${min ?? ""}-${max ?? ""}`).join(",")
    : undefined;
}

type Variety = { id: number; types: string[]; stats: Record<string, number> };

export const statTotal = (stats: Record<string, number>) =>
  Object.values(stats).reduce((sum, value) => sum + value, 0);

export const statValue = (stats: Record<string, number>, stat: StatIdentifier) =>
  stat === "total" ? statTotal(stats) : stats[stat];

/**
 * Variétés qui remplissent tous les critères. `ids` : celles que le serveur a retenues
 * pour le talent et les attaques, `null` si aucun n'est demandé. Une statistique absente
 * de la génération (Spécial après la première) n'est jamais dans les bornes.
 */
export function filterVarieties<T extends Variety>(
  entries: T[],
  { types, ranges, ids }: { types: string[]; ranges: StatRange[]; ids: ReadonlySet<number> | null },
) {
  return entries.filter(
    (entry) =>
      types.every((type) => entry.types.includes(type)) &&
      (!ids || ids.has(entry.id)) &&
      ranges.every(({ stat, min, max }) => {
        const value = statValue(entry.stats, stat);
        return (
          value !== undefined && (min === null || value >= min) && (max === null || value <= max)
        );
      }),
  );
}

/** De la plus haute valeur à la plus basse ; sans tri, l'ordre du Pokédex reste. */
export function sortVarieties<T extends Variety>(entries: T[], stat: StatIdentifier | undefined) {
  if (!stat) return entries;
  return [...entries].sort(
    (a, b) => (statValue(b.stats, stat) ?? 0) - (statValue(a.stats, stat) ?? 0),
  );
}
