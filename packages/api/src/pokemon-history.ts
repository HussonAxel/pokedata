import {
  ability,
  abilityName,
  pokemonAbility,
  pokemonStat,
  pokemonType,
  stat,
  type,
  typeName,
} from "@pokedata/db/schema/catalog";
import { and, asc, eq } from "drizzle-orm";

import type { Context } from "./context";

type HistoryType = { identifier: string; name: string };
type HistoryAbility = { identifier: string; name: string; isHidden: boolean };

/** Ce qui varie chez un Pokémon à une génération donnée. */
export type GenerationSnapshot = {
  generationId: number;
  types: HistoryType[];
  /** Statistiques de base, dans l'ordre du jeu. */
  stats: { identifier: string; baseStat: number }[];
  abilities: HistoryAbility[];
};

/** Ce qui a changé en arrivant à une génération ; `null` ou vide : rien. */
export type GenerationChange = {
  generationId: number;
  types: { from: HistoryType[]; to: HistoryType[] } | null;
  stats: { identifier: string; from: number; to: number }[];
  abilities: { from: HistoryAbility[]; to: HistoryAbility[] } | null;
};

const typeKey = (types: HistoryType[]) => types.map((entry) => entry.identifier).join();
const abilityKey = (abilities: HistoryAbility[]) =>
  abilities.map((entry) => `${entry.identifier}:${entry.isHidden}`).join();

/** Les talents cachés arrivent d'un coup, avec Noir et Blanc. */
const FIRST_HIDDEN_ABILITY_GENERATION = 5;

/**
 * Différences d'une génération à la suivante. Trois changements valent pour presque tous
 * les Pokémon et n'apprennent donc rien ici : la scission du Spécial en deuxième
 * génération, l'apparition des talents en troisième, celle des talents cachés en cinquième.
 */
export function historyChanges(snapshots: GenerationSnapshot[]): GenerationChange[] {
  return snapshots.flatMap((current, index) => {
    const previous = snapshots[index - 1];
    if (!previous) return [];

    const before = new Map(previous.stats.map((entry) => [entry.identifier, entry.baseStat]));
    const stats = current.stats.flatMap(({ identifier, baseStat }) => {
      const from = before.get(identifier);
      return from === undefined || from === baseStat ? [] : [{ identifier, from, to: baseStat }];
    });
    const types =
      typeKey(previous.types) === typeKey(current.types)
        ? null
        : { from: previous.types, to: current.types };
    const currentAbilities =
      current.generationId === FIRST_HIDDEN_ABILITY_GENERATION
        ? current.abilities.filter((entry) => !entry.isHidden)
        : current.abilities;
    const abilities =
      !previous.abilities.length || abilityKey(previous.abilities) === abilityKey(currentAbilities)
        ? null
        : { from: previous.abilities, to: currentAbilities };

    return types || stats.length || abilities
      ? [{ generationId: current.generationId, types, stats, abilities }]
      : [];
  });
}

/** Changements d'une variété au fil des générations. */
export async function selectHistory(
  db: Context["db"],
  pokemonId: number,
  language: "fr" | "en",
): Promise<GenerationChange[]> {
  const [types, stats, abilities] = await Promise.all([
    db
      .select({
        generationId: pokemonType.generationId,
        identifier: type.identifier,
        name: typeName.name,
      })
      .from(pokemonType)
      .innerJoin(type, eq(type.id, pokemonType.typeId))
      .innerJoin(typeName, and(eq(typeName.typeId, type.id), eq(typeName.language, language)))
      .where(eq(pokemonType.pokemonId, pokemonId))
      .orderBy(asc(pokemonType.generationId), asc(pokemonType.slot)),
    db
      .select({
        generationId: pokemonStat.generationId,
        identifier: stat.identifier,
        baseStat: pokemonStat.baseStat,
      })
      .from(pokemonStat)
      .innerJoin(stat, eq(stat.id, pokemonStat.statId))
      .where(eq(pokemonStat.pokemonId, pokemonId))
      .orderBy(asc(pokemonStat.generationId), asc(pokemonStat.statId)),
    db
      .select({
        generationId: pokemonAbility.generationId,
        identifier: ability.identifier,
        name: abilityName.name,
        isHidden: pokemonAbility.isHidden,
      })
      .from(pokemonAbility)
      .innerJoin(ability, eq(ability.id, pokemonAbility.abilityId))
      .innerJoin(
        abilityName,
        and(eq(abilityName.abilityId, ability.id), eq(abilityName.language, language)),
      )
      .where(eq(pokemonAbility.pokemonId, pokemonId))
      .orderBy(asc(pokemonAbility.generationId), asc(pokemonAbility.slot)),
  ]);

  const at = <T extends { generationId: number }>(rows: T[], generationId: number) =>
    rows.flatMap(({ generationId: rowGeneration, ...row }) =>
      rowGeneration === generationId ? [row] : [],
    );
  const generations = [...new Set(types.map((row) => row.generationId))];

  return historyChanges(
    generations.map((generationId) => ({
      generationId,
      types: at(types, generationId),
      stats: at(stats, generationId),
      abilities: at(abilities, generationId),
    })),
  );
}
