import {
  ability,
  abilityEffect,
  abilityName,
  pokemon,
  pokemonAbility,
  pokemonName,
  species,
} from "@pokedata/db/schema/catalog";
import { and, asc, eq, lte } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { abilityDescription } from "../ability-description";
import {
  detailInput,
  formColumns,
  pokemonEntryColumns,
  pokemonNameIn,
  scopeInput,
  withoutRedundantForms,
} from "../catalog-input";
import { publicProcedure } from "../index";

/** Nom anglais, pour que la recherche le trouve aussi. */
const englishAbilityName = alias(abilityName, "english_ability_name");

/** Talents connus à la génération consultée, par ordre alphabétique. */
const list = publicProcedure.input(scopeInput).handler(async ({ context, input }) => {
  const entries = await context.db
    .select({
      id: ability.id,
      identifier: ability.identifier,
      name: abilityName.name,
      englishName: englishAbilityName.name,
      introducedIn: ability.generationId,
    })
    .from(ability)
    .innerJoin(
      abilityName,
      and(eq(abilityName.abilityId, ability.id), eq(abilityName.language, input.locale)),
    )
    .leftJoin(
      englishAbilityName,
      and(eq(englishAbilityName.abilityId, ability.id), eq(englishAbilityName.language, "en")),
    )
    .where(lte(ability.generationId, input.generationId))
    .orderBy(asc(abilityName.name));

  return { generationId: input.generationId, entries };
});

const detail = publicProcedure.input(detailInput).handler(async ({ context, input }) => {
  const [entry] = await context.db
    .select({
      id: ability.id,
      identifier: ability.identifier,
      name: abilityName.name,
      introducedIn: ability.generationId,
      description: abilityDescription(input.locale, input.generationId),
      effect: abilityEffect.effect,
    })
    .from(ability)
    .innerJoin(
      abilityName,
      and(eq(abilityName.abilityId, ability.id), eq(abilityName.language, input.locale)),
    )
    .leftJoin(
      abilityEffect,
      and(eq(abilityEffect.abilityId, ability.id), eq(abilityEffect.language, input.locale)),
    )
    .where(
      and(eq(ability.identifier, input.identifier), lte(ability.generationId, input.generationId)),
    )
    .limit(1);

  if (!entry) return null;

  const holders = await context.db
    .select({
      ...pokemonEntryColumns,
      ...formColumns,
      slot: pokemonAbility.slot,
      isHidden: pokemonAbility.isHidden,
    })
    .from(pokemonAbility)
    .innerJoin(pokemon, eq(pokemon.id, pokemonAbility.pokemonId))
    .innerJoin(species, eq(species.id, pokemon.speciesId))
    .innerJoin(pokemonName, pokemonNameIn(input.locale))
    .where(
      and(
        eq(pokemonAbility.abilityId, entry.id),
        eq(pokemonAbility.generationId, input.generationId),
      ),
    )
    .orderBy(asc(species.id), asc(pokemon.id));

  return { ...entry, pokemon: withoutRedundantForms(holders) };
});

export const talentsRouter = { list, detail };
