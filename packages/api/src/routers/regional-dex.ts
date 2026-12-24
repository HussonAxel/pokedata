import {
  pokedex,
  pokedexEntry,
  pokedexName,
  pokedexVersionGroup,
  pokemon,
  pokemonType,
  species,
  speciesName,
  type,
  versionGroup,
} from "@pokedata/db/schema/catalog";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { identifier, locale } from "../catalog-input";
import { publicProcedure } from "../index";

/** Le Pokédex national a déjà sa propre page. */
const NATIONAL_POKEDEX = "national";

/** Pokédex régionaux de la série principale, dans l'ordre de sortie des jeux. */
const list = publicProcedure.input(z.object({ locale })).handler(async ({ context, input }) => {
  const entries = await context.db
    .select({
      identifier: pokedex.identifier,
      name: pokedexName.name,
      generationId: sql<number>`min(${versionGroup.generationId})`,
      versionGroupIds: sql<number[]>`array_agg(${versionGroup.id} order by ${versionGroup.order})`,
    })
    .from(pokedex)
    .innerJoin(
      pokedexName,
      and(eq(pokedexName.pokedexId, pokedex.id), eq(pokedexName.language, input.locale)),
    )
    .innerJoin(pokedexVersionGroup, eq(pokedexVersionGroup.pokedexId, pokedex.id))
    .innerJoin(versionGroup, eq(versionGroup.id, pokedexVersionGroup.versionGroupId))
    .where(and(eq(pokedex.isMainSeries, true), ne(pokedex.identifier, NATIONAL_POKEDEX)))
    .groupBy(pokedex.id, pokedexName.name)
    .orderBy(sql`min(${versionGroup.order})`, asc(pokedex.id));

  return { entries };
});

/** Un Pokédex régional et ses espèces, dans sa numérotation. */
const detail = publicProcedure
  .input(z.object({ locale, identifier }))
  .handler(async ({ context, input }) => {
    const [entry] = await context.db
      .select({
        id: pokedex.id,
        identifier: pokedex.identifier,
        name: pokedexName.name,
        description: pokedexName.description,
        // Les fiches s'ouvrent à la génération la plus récente des jeux du Pokédex.
        generationId: sql<number>`max(${versionGroup.generationId})`,
        versionGroupIds: sql<
          number[]
        >`array_agg(${versionGroup.id} order by ${versionGroup.order})`,
      })
      .from(pokedex)
      .innerJoin(
        pokedexName,
        and(eq(pokedexName.pokedexId, pokedex.id), eq(pokedexName.language, input.locale)),
      )
      .innerJoin(pokedexVersionGroup, eq(pokedexVersionGroup.pokedexId, pokedex.id))
      .innerJoin(versionGroup, eq(versionGroup.id, pokedexVersionGroup.versionGroupId))
      .where(and(eq(pokedex.identifier, input.identifier), eq(pokedex.isMainSeries, true)))
      .groupBy(pokedex.id, pokedexName.name, pokedexName.description)
      .limit(1);

    if (!entry) return null;

    const entries = await context.db
      .select({
        number: pokedexEntry.number,
        pokemonId: pokemon.id,
        identifier: pokemon.identifier,
        name: speciesName.name,
        types: sql<string[]>`coalesce(
          array_agg(${type.identifier} order by ${pokemonType.slot}) filter (where ${type.identifier} is not null),
          '{}'
        )`,
      })
      .from(pokedexEntry)
      .innerJoin(species, eq(species.id, pokedexEntry.speciesId))
      .innerJoin(
        speciesName,
        and(eq(speciesName.speciesId, species.id), eq(speciesName.language, input.locale)),
      )
      .innerJoin(pokemon, and(eq(pokemon.speciesId, species.id), eq(pokemon.isDefault, true)))
      .leftJoin(
        pokemonType,
        and(
          eq(pokemonType.pokemonId, pokemon.id),
          eq(pokemonType.generationId, entry.generationId),
        ),
      )
      .leftJoin(type, eq(type.id, pokemonType.typeId))
      .where(eq(pokedexEntry.pokedexId, entry.id))
      .groupBy(pokedexEntry.number, pokemon.id, species.id, speciesName.name)
      .orderBy(asc(pokedexEntry.number), asc(species.id));

    return { ...entry, entries };
  });

export const regionalDexRouter = { list, detail };
