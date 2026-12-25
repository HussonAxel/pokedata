import {
  ability,
  item,
  itemCategory,
  itemName,
  move,
  pokemon,
  pokemonName,
  pokemonStat,
  pokemonType,
  species,
  speciesFlavorText,
  speciesName,
  stat,
  type,
  typeName,
  version,
  versionGroup,
} from "@pokedata/db/schema/catalog";
import { and, asc, count, desc, eq, lte } from "drizzle-orm";
import { z } from "zod";

import { pokemonNameIn, scopeInput } from "../catalog-input";
import { pickFeaturedIndex } from "../featured-pokemon";
import { publicProcedure } from "../index";
import { obtainableItem } from "../obtainable-item";

/**
 * Taille du catalogue à une génération : les chiffres de l'accueil. Chacun compte ce que montre
 * la page vers laquelle il mène : les espèces, sans leurs formes, et les objets qu'on peut obtenir.
 */
const stats = publicProcedure.input(scopeInput).handler(async ({ context, input }) => {
  const [[speciesCount], [abilities], [moves], [items], [types]] = await Promise.all([
    context.db
      .select({ value: count() })
      .from(pokemon)
      .innerJoin(
        pokemonType,
        and(
          eq(pokemonType.pokemonId, pokemon.id),
          eq(pokemonType.generationId, input.generationId),
          eq(pokemonType.slot, 1),
        ),
      )
      .where(eq(pokemon.isDefault, true)),
    context.db
      .select({ value: count() })
      .from(ability)
      .where(lte(ability.generationId, input.generationId)),
    context.db
      .select({ value: count() })
      .from(move)
      .where(lte(move.generationId, input.generationId)),
    context.db
      .select({ value: count() })
      .from(item)
      .innerJoin(itemName, and(eq(itemName.itemId, item.id), eq(itemName.language, input.locale)))
      .leftJoin(itemCategory, eq(itemCategory.id, item.categoryId))
      .where(obtainableItem),
    context.db
      .select({ value: count() })
      .from(type)
      .where(lte(type.generationId, input.generationId)),
  ]);

  return {
    generationId: input.generationId,
    species: speciesCount?.value ?? 0,
    abilities: abilities?.value ?? 0,
    moves: moves?.value ?? 0,
    items: items?.value ?? 0,
    types: types?.value ?? 0,
  };
});

const featuredInput = scopeInput.extend({
  offset: z.number().int().min(0).max(10_000).default(0),
});

/**
 * Pokémon à la une de l'accueil : une espèce existant à la génération consultée,
 * choisie pour la journée (ou avancée par `offset`).
 */
const featured = publicProcedure.input(featuredInput).handler(async ({ context, input }) => {
  const candidates = await context.db
    .select({ id: pokemon.id })
    .from(pokemon)
    .innerJoin(
      pokemonType,
      and(
        eq(pokemonType.pokemonId, pokemon.id),
        eq(pokemonType.generationId, input.generationId),
        eq(pokemonType.slot, 1),
      ),
    )
    .where(eq(pokemon.isDefault, true))
    .orderBy(asc(pokemon.speciesId), asc(pokemon.id));

  const index = pickFeaturedIndex(candidates.length, new Date(), input.offset);
  const chosen = index >= 0 ? candidates[index] : undefined;
  if (!chosen) return null;

  const [[entry], types, statsRows] = await Promise.all([
    context.db
      .select({
        id: pokemon.id,
        identifier: pokemon.identifier,
        speciesId: species.id,
        dexNumber: species.id,
        introducedIn: species.generationId,
        name: pokemonName.name,
        genus: speciesName.genus,
      })
      .from(pokemon)
      .innerJoin(species, eq(species.id, pokemon.speciesId))
      .innerJoin(pokemonName, pokemonNameIn(input.locale))
      .innerJoin(
        speciesName,
        and(eq(speciesName.speciesId, species.id), eq(speciesName.language, input.locale)),
      )
      .where(eq(pokemon.id, chosen.id))
      .limit(1),
    context.db
      .select({
        slot: pokemonType.slot,
        identifier: type.identifier,
        name: typeName.name,
      })
      .from(pokemonType)
      .innerJoin(type, eq(type.id, pokemonType.typeId))
      .innerJoin(typeName, and(eq(typeName.typeId, type.id), eq(typeName.language, input.locale)))
      .where(
        and(eq(pokemonType.pokemonId, chosen.id), eq(pokemonType.generationId, input.generationId)),
      )
      .orderBy(asc(pokemonType.slot)),
    context.db
      .select({
        identifier: stat.identifier,
        baseStat: pokemonStat.baseStat,
      })
      .from(pokemonStat)
      .innerJoin(stat, eq(stat.id, pokemonStat.statId))
      .where(
        and(eq(pokemonStat.pokemonId, chosen.id), eq(pokemonStat.generationId, input.generationId)),
      )
      .orderBy(asc(stat.id)),
  ]);

  if (!entry) return null;

  const descriptions = await context.db
    .select({
      flavorText: speciesFlavorText.flavorText,
      generationId: versionGroup.generationId,
    })
    .from(speciesFlavorText)
    .innerJoin(version, eq(version.id, speciesFlavorText.versionId))
    .innerJoin(versionGroup, eq(versionGroup.id, version.versionGroupId))
    .where(
      and(
        eq(speciesFlavorText.speciesId, entry.speciesId),
        eq(speciesFlavorText.language, input.locale),
      ),
    )
    .orderBy(desc(speciesFlavorText.versionId));

  // Privilégie une description d'un jeu de la génération consultée (ou antérieure).
  const preferred =
    descriptions.find((row) => row.generationId <= input.generationId) ?? descriptions[0];
  const description = preferred ? preferred.flavorText.replace(/\s+/g, " ").trim() : null;

  return {
    id: entry.id,
    identifier: entry.identifier,
    dexNumber: entry.dexNumber,
    introducedIn: entry.introducedIn,
    name: entry.name,
    genus: entry.genus,
    generationId: input.generationId,
    types,
    stats: statsRows,
    statTotal: statsRows.reduce((total, line) => total + line.baseStat, 0),
    description: description || null,
  };
});

export const catalogRouter = { stats, featured };
