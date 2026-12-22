import {
  encounter,
  encounterCondition,
  encounterConditionValue,
  encounterConditionValueName,
  encounterMethodName,
  location,
  locationArea,
  locationAreaName,
  locationName,
  version,
  versionGroup,
} from "@pokedata/db/schema/catalog";
import { and, asc, eq, inArray, sql, type SQL } from "drizzle-orm";

import type { Context } from "./context";
import { conditionLabel } from "./encounter-labels";
import { groupEncounters } from "./encounters";

/**
 * Rencontres d'une génération, regroupées par Pokémon, zone, méthode et version. `where`
 * choisit le point de vue : celles d'un Pokémon, ou celles d'un lieu.
 */
export async function selectEncounters(
  db: Context["db"],
  {
    language,
    generationId,
    where,
  }: { language: "fr" | "en"; generationId: number; where: SQL | undefined },
) {
  const slots = await db
    .select({
      id: encounter.id,
      pokemonId: encounter.pokemonId,
      locationId: location.id,
      locationIdentifier: location.identifier,
      location: locationName.name,
      areaId: locationArea.id,
      // Zone sans nom propre (« main ») : celui du lieu, à défaut l'identifiant.
      area: sql<string>`coalesce(${locationAreaName.name}, ${locationName.name}, ${locationArea.identifier})`,
      method: encounterMethodName.name,
      versionId: encounter.versionId,
      versionGroupId: version.versionGroupId,
      minLevel: encounter.minLevel,
      maxLevel: encounter.maxLevel,
      rarity: encounter.rarity,
    })
    .from(encounter)
    .innerJoin(locationArea, eq(locationArea.id, encounter.locationAreaId))
    .innerJoin(location, eq(location.id, locationArea.locationId))
    .leftJoin(
      locationName,
      and(eq(locationName.locationId, location.id), eq(locationName.language, language)),
    )
    .leftJoin(
      locationAreaName,
      and(
        eq(locationAreaName.locationAreaId, locationArea.id),
        eq(locationAreaName.language, language),
      ),
    )
    .leftJoin(
      encounterMethodName,
      and(
        eq(encounterMethodName.methodId, encounter.methodId),
        eq(encounterMethodName.language, language),
      ),
    )
    .innerJoin(version, eq(version.id, encounter.versionId))
    .innerJoin(
      versionGroup,
      and(eq(versionGroup.id, version.versionGroupId), eq(versionGroup.generationId, generationId)),
    )
    .where(where)
    .orderBy(asc(location.id), asc(encounter.minLevel));

  if (!slots.length) return [];

  const conditionColumns = {
    valueId: encounterConditionValue.id,
    kind: encounterConditionValue.kind,
    identifier: encounterConditionValue.identifier,
    name: sql<string>`coalesce(${encounterConditionValueName.name}, ${encounterConditionValue.identifier})`,
  };
  const conditionName = and(
    eq(encounterConditionValueName.valueId, encounterConditionValue.id),
    eq(encounterConditionValueName.language, language),
  );
  // Conditions de chaque emplacement, et toutes celles possibles dans les mêmes zones.
  const [links, universe] = await Promise.all([
    db
      .select({ encounterId: encounterCondition.encounterId, ...conditionColumns })
      .from(encounterCondition)
      .innerJoin(
        encounterConditionValue,
        eq(encounterConditionValue.id, encounterCondition.valueId),
      )
      .leftJoin(encounterConditionValueName, conditionName)
      .where(
        inArray(
          encounterCondition.encounterId,
          slots.map((slot) => slot.id),
        ),
      ),
    db
      .selectDistinct({
        areaId: encounter.locationAreaId,
        versionId: encounter.versionId,
        ...conditionColumns,
      })
      .from(encounter)
      .innerJoin(encounterCondition, eq(encounterCondition.encounterId, encounter.id))
      .innerJoin(
        encounterConditionValue,
        eq(encounterConditionValue.id, encounterCondition.valueId),
      )
      .leftJoin(encounterConditionValueName, conditionName)
      .where(
        and(
          inArray(encounter.locationAreaId, [...new Set(slots.map((slot) => slot.areaId))]),
          inArray(encounter.versionId, [...new Set(slots.map((slot) => slot.versionId))]),
        ),
      ),
  ]);
  const label = <T extends { identifier: string; name: string }>(row: T) => ({
    ...row,
    name: conditionLabel(row.identifier, row.name, language),
  });
  return groupEncounters(slots, links.map(label), universe.map(label));
}
