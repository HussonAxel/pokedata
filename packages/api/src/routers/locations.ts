import {
  encounter,
  location,
  locationArea,
  locationName,
  pokemon,
  pokemonName,
  pokemonType,
  region,
  regionName,
  species,
  type,
  version,
  versionGroup,
} from "@pokedata/db/schema/catalog";
import { and, asc, countDistinct, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import { detailInput, pokemonEntryColumns, pokemonNameIn, scopeInput } from "../catalog-input";
import type { Context } from "../context";
import { selectEncounters } from "../encounter-queries";
import { publicProcedure } from "../index";

/** Nom anglais, pour que la recherche le trouve aussi. */
const englishLocationName = alias(locationName, "english_location_name");

/** Quelques lieux n'ont aucun nom dans la source (Mirage Island) : leur identifiant en tient lieu. */
const nameOrIdentifier = sql<string>`coalesce(${locationName.name}, ${location.identifier})`;

const collator = new Intl.Collator("fr", { numeric: true });

/** Lieux qui ont des Pokémon sauvages à la génération consultée, par région puis par nom. */
const list = publicProcedure.input(scopeInput).handler(async ({ context, input }) => {
  const entries = await context.db
    .select({
      id: location.id,
      identifier: location.identifier,
      name: nameOrIdentifier,
      englishName: englishLocationName.name,
      regionId: location.regionId,
      region: regionName.name,
      pokemon: countDistinct(encounter.pokemonId),
    })
    .from(encounter)
    .innerJoin(version, eq(version.id, encounter.versionId))
    .innerJoin(
      versionGroup,
      and(
        eq(versionGroup.id, version.versionGroupId),
        eq(versionGroup.generationId, input.generationId),
      ),
    )
    .innerJoin(locationArea, eq(locationArea.id, encounter.locationAreaId))
    .innerJoin(location, eq(location.id, locationArea.locationId))
    .leftJoin(
      locationName,
      and(eq(locationName.locationId, location.id), eq(locationName.language, input.locale)),
    )
    .leftJoin(
      englishLocationName,
      and(eq(englishLocationName.locationId, location.id), eq(englishLocationName.language, "en")),
    )
    .leftJoin(
      regionName,
      and(eq(regionName.regionId, location.regionId), eq(regionName.language, input.locale)),
    )
    .groupBy(location.id, locationName.name, englishLocationName.name, regionName.name);

  entries.sort((a, b) => (a.regionId ?? 0) - (b.regionId ?? 0) || collator.compare(a.name, b.name));
  return { generationId: input.generationId, entries };
});

/** Variétés rencontrées, avec leur typage à la génération consultée. */
async function pokemonById(
  db: Context["db"],
  ids: number[],
  { locale, generationId }: { locale: "fr" | "en"; generationId: number },
) {
  const rows = await db
    .select({
      ...pokemonEntryColumns,
      types: sql<string[]>`array_agg(${type.identifier} order by ${pokemonType.slot})`,
    })
    .from(pokemon)
    .innerJoin(species, eq(species.id, pokemon.speciesId))
    .innerJoin(pokemonName, pokemonNameIn(locale))
    .innerJoin(
      pokemonType,
      and(eq(pokemonType.pokemonId, pokemon.id), eq(pokemonType.generationId, generationId)),
    )
    .innerJoin(type, eq(type.id, pokemonType.typeId))
    .where(inArray(pokemon.id, ids))
    .groupBy(pokemon.id, species.id, pokemonName.name);
  return new Map(rows.map((row) => [row.id, row]));
}

/**
 * Pokémon sauvages d'un lieu dans une version : `versionId` si le lieu y a des rencontres,
 * sinon la première version documentée de la génération.
 */
const detail = publicProcedure
  .input(detailInput.extend({ versionId: z.number().int().optional() }))
  .handler(async ({ context, input }) => {
    const [entry] = await context.db
      .select({
        id: location.id,
        identifier: location.identifier,
        name: nameOrIdentifier,
        region: regionName.name,
      })
      .from(location)
      .leftJoin(
        locationName,
        and(eq(locationName.locationId, location.id), eq(locationName.language, input.locale)),
      )
      .leftJoin(region, eq(region.id, location.regionId))
      .leftJoin(
        regionName,
        and(eq(regionName.regionId, region.id), eq(regionName.language, input.locale)),
      )
      .where(eq(location.identifier, input.identifier))
      .limit(1);

    if (!entry) return null;

    // Toutes générations confondues : la fiche propose aussi les autres époques du lieu.
    const documented = await context.db
      .selectDistinct({ versionId: version.id, generationId: versionGroup.generationId })
      .from(encounter)
      .innerJoin(locationArea, eq(locationArea.id, encounter.locationAreaId))
      .innerJoin(version, eq(version.id, encounter.versionId))
      .innerJoin(versionGroup, eq(versionGroup.id, version.versionGroupId))
      .where(eq(locationArea.locationId, entry.id))
      .orderBy(asc(version.id));
    const versions = documented
      .filter((row) => row.generationId === input.generationId)
      .map((row) => row.versionId);
    const versionId = versions.find((id) => id === input.versionId) ?? versions[0] ?? null;

    const encounters =
      versionId === null
        ? []
        : await selectEncounters(context.db, {
            language: input.locale,
            generationId: input.generationId,
            where: and(eq(locationArea.locationId, entry.id), eq(encounter.versionId, versionId)),
          });
    const pokemonEntries = await pokemonById(
      context.db,
      [...new Set(encounters.map((group) => group.pokemonId))],
      input,
    );

    const rows = encounters.flatMap((group) => {
      const found = pokemonEntries.get(group.pokemonId);
      return found ? [{ ...group, pokemon: found }] : [];
    });
    const areas = [...new Map(rows.map((row) => [row.areaId, row.area]))]
      .map(([id, name]) => ({
        id,
        name,
        // Par méthode, puis du plus fréquent au plus rare.
        encounters: rows
          .filter((row) => row.areaId === id)
          .sort(
            (a, b) =>
              collator.compare(a.method ?? "", b.method ?? "") ||
              (b.rate ?? 0) - (a.rate ?? 0) ||
              a.pokemon.dexNumber - b.pokemon.dexNumber,
          ),
      }))
      .sort((a, b) => collator.compare(a.name, b.name));

    return {
      ...entry,
      generationId: input.generationId,
      generations: [...new Set(documented.map((row) => row.generationId))].sort((a, b) => a - b),
      versions,
      versionId,
      areas,
    };
  });

export const locationsRouter = { list, detail };
