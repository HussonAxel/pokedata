import {
  ability,
  move,
  pokemon,
  pokemonAbility,
  pokemonMove,
  pokemonName,
  pokemonStat,
  pokemonType,
  species,
  stat,
  type,
  versionGroup,
} from "@pokedata/db/schema/catalog";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import {
  formColumns,
  generationId,
  identifier,
  pokemonEntryColumns,
  pokemonNameIn,
  scopeInput,
} from "../catalog-input";
import { distinctVarieties } from "../distinct-varieties";
import { publicProcedure } from "../index";

const englishPokemonName = alias(pokemonName, "english_pokemon_name");

/**
 * Toutes les variétés d'une génération avec types et statistiques, Méga-Évolutions
 * comprises : la matière de la recherche avancée et des outils, filtrée et triée dans le
 * navigateur. Une forme n'a sa ligne que si elle se joue autrement.
 */
export const varieties = publicProcedure.input(scopeInput).handler(async ({ context, input }) => {
  const rows = await context.db
    .select({
      ...pokemonEntryColumns,
      ...formColumns,
      englishName: englishPokemonName.name,
      types: sql<string[]>`(
        select array_agg(${type.identifier} order by ${pokemonType.slot})
        from ${pokemonType}
        join ${type} on ${type.id} = ${pokemonType.typeId}
        where ${pokemonType.pokemonId} = ${pokemon.id}
          and ${pokemonType.generationId} = ${input.generationId}
      )`,
      stats: sql<Record<string, number>>`(
        select json_object_agg(${stat.identifier}, ${pokemonStat.baseStat} order by ${stat.id})
        from ${pokemonStat}
        join ${stat} on ${stat.id} = ${pokemonStat.statId}
        where ${pokemonStat.pokemonId} = ${pokemon.id}
          and ${pokemonStat.generationId} = ${input.generationId}
      )`,
    })
    .from(pokemon)
    .innerJoin(species, eq(species.id, pokemon.speciesId))
    .innerJoin(pokemonName, pokemonNameIn(input.locale))
    .leftJoin(
      englishPokemonName,
      and(eq(englishPokemonName.pokemonId, pokemon.id), eq(englishPokemonName.language, "en")),
    )
    .where(
      and(
        // Une variété absente à cette époque n'a aucune statistique.
        sql`exists (
          select 1 from ${pokemonStat}
          where ${pokemonStat.pokemonId} = ${pokemon.id}
            and ${pokemonStat.generationId} = ${input.generationId}
        )`,
        // Méga-Évolutions, Primo-Résurgences et dominants : la source les garde aux
        // générations suivantes, alors qu'aucun jeu n'y permet de les jouer.
        sql`(${pokemon.identifier} !~ '-(mega|primal|totem)(-|$)' or exists (
          select 1 from ${pokemonMove}
          join ${versionGroup} on ${versionGroup.id} = ${pokemonMove.versionGroupId}
          where ${pokemonMove.pokemonId} = ${pokemon.id}
            and ${versionGroup.generationId} = ${input.generationId}
        ))`,
      ),
    )
    .orderBy(asc(species.id), desc(pokemon.isDefault), asc(pokemon.id));

  return { generationId: input.generationId, entries: distinctVarieties(rows) };
});

/** Attaques qu'on peut demander ensemble : les quatre d'un même Pokémon. */
export const MAX_SEARCHED_MOVES = 4;

/** Variétés qui peuvent avoir ce talent et apprendre toutes ces attaques, par identifiant. */
export const matching = publicProcedure
  .input(
    z.object({
      generationId,
      moves: z.array(identifier).max(MAX_SEARCHED_MOVES).default([]),
      ability: identifier.optional(),
    }),
  )
  .handler(async ({ context, input }) => {
    const rows = await context.db
      .select({ id: pokemon.id })
      .from(pokemon)
      .where(
        and(
          ...input.moves.map(
            (searched) => sql`exists (
              select 1 from ${pokemonMove}
              join ${move} on ${move.id} = ${pokemonMove.moveId}
              join ${versionGroup} on ${versionGroup.id} = ${pokemonMove.versionGroupId}
              where ${pokemonMove.pokemonId} = ${pokemon.id}
                and ${move.identifier} = ${searched}
                and ${versionGroup.generationId} = ${input.generationId}
            )`,
          ),
          input.ability === undefined
            ? undefined
            : sql`exists (
                select 1 from ${pokemonAbility}
                join ${ability} on ${ability.id} = ${pokemonAbility.abilityId}
                where ${pokemonAbility.pokemonId} = ${pokemon.id}
                  and ${ability.identifier} = ${input.ability}
                  and ${pokemonAbility.generationId} = ${input.generationId}
              )`,
        ),
      )
      .orderBy(asc(pokemon.id));
    return rows.map((row) => row.id);
  });
