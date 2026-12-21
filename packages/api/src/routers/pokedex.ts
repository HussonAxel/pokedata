import {
  generation,
  ability,
  abilityName,
  eggGroup,
  eggGroupName,
  encounter,
  encounterCondition,
  encounterConditionValue,
  encounterConditionValueName,
  encounterMethodName,
  evolutionTriggerName,
  item,
  itemName,
  location,
  locationArea,
  locationAreaName,
  locationName,
  move,
  moveName,
  moveStat,
  pokemonAbility,
  pokemonEggGroup,
  pokemonEvolution,
  pokemonMove,
  pokemon,
  pokemonForm,
  pokemonStat,
  pokemonType,
  species,
  speciesName,
  speciesFlavorText,
  stat,
  type,
  typeName,
  typeEfficacy,
  versionGroup,
  version,
} from "@pokedata/db/schema/catalog";
import { and, asc, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import type { Context } from "../context";
import { abilityDescription } from "../ability-description";
import { moveDescription } from "../flavor-text";
import { generationId, locale } from "../catalog-input";
import {
  conditionsForForm,
  conditionsForGeneration,
  formSuffix,
  isRegionalForm,
  resolveEvolutionFamily,
} from "../evolution-family";
import { conditionLabel, groupEncounters } from "../encounters";
import { publicProcedure } from "../index";

export { LATEST_GENERATION } from "../catalog-input";

/** Nom anglais, pour que la recherche le trouve aussi. */
const englishSpeciesName = alias(speciesName, "english_species_name");

/**
 * Index compact du Pokédex : une ligne par variété par défaut, plus les formes
 * régionales (Alola, Galar, Hisui, Paldea) juste après leur espèce, sans
 * description ni statistique. L'intégralité tient en une réponse (~1 100
 * lignes), ce qui permet de faire la recherche et les filtres dans le
 * navigateur, sans requête réseau à chaque frappe. Les données ne changent
 * qu'à l'import : le client peut la garder en cache indéfiniment.
 */
const index = publicProcedure
  .input(z.object({ locale, generationId }))
  .handler(async ({ context, input }) => {
    const rows = await context.db
      .select({
        id: pokemon.id,
        identifier: pokemon.identifier,
        isDefault: pokemon.isDefault,
        speciesIdentifier: species.identifier,
        dexNumber: species.id,
        name: speciesName.name,
        englishName: englishSpeciesName.name,
        types: sql<string[]>`array_agg(${type.identifier} order by ${pokemonType.slot})`,
      })
      .from(pokemon)
      .innerJoin(species, eq(species.id, pokemon.speciesId))
      .innerJoin(
        speciesName,
        and(eq(speciesName.speciesId, species.id), eq(speciesName.language, input.locale)),
      )
      .leftJoin(
        englishSpeciesName,
        and(eq(englishSpeciesName.speciesId, species.id), eq(englishSpeciesName.language, "en")),
      )
      .innerJoin(
        pokemonType,
        // La jointure sur la génération filtre aussi l'existence : une variété
        // absente à cette époque n'a aucune ligne de typage.
        and(
          eq(pokemonType.pokemonId, pokemon.id),
          eq(pokemonType.generationId, input.generationId),
        ),
      )
      .innerJoin(type, eq(type.id, pokemonType.typeId))
      .groupBy(pokemon.id, species.id, speciesName.name, englishSpeciesName.name)
      .orderBy(asc(species.id), asc(pokemon.id));

    const entries = rows.flatMap(({ isDefault, speciesIdentifier, ...row }) => {
      const suffix = formSuffix({ identifier: row.identifier, isDefault, speciesIdentifier });
      return isDefault || isRegionalForm(suffix) ? [{ ...row, formSuffix: suffix }] : [];
    });

    return { generationId: input.generationId, entries };
  });

/** Référentiel des filtres : types et générations disponibles, libellés traduits. */
const reference = publicProcedure
  .input(z.object({ locale, generationId }))
  .handler(async ({ context, input }) => {
    const [types, generations] = await Promise.all([
      context.db
        .select({ id: type.id, identifier: type.identifier, name: typeName.name })
        .from(type)
        .innerJoin(typeName, and(eq(typeName.typeId, type.id), eq(typeName.language, input.locale)))
        .where(sql`${type.generationId} <= ${input.generationId}`)
        .orderBy(asc(type.id)),
      context.db
        .select({ id: generation.id, identifier: generation.identifier })
        .from(generation)
        .orderBy(asc(generation.id)),
    ]);

    return { types, generations };
  });

/** Typage d'une variété à une génération, dans l'ordre des emplacements. */
function selectTypes(
  db: Context["db"],
  pokemonId: number,
  scope: { locale: "fr" | "en"; generationId: number },
) {
  return db
    .select({
      id: type.id,
      slot: pokemonType.slot,
      identifier: type.identifier,
      name: typeName.name,
    })
    .from(pokemonType)
    .innerJoin(type, eq(type.id, pokemonType.typeId))
    .innerJoin(typeName, and(eq(typeName.typeId, type.id), eq(typeName.language, scope.locale)))
    .where(
      and(eq(pokemonType.pokemonId, pokemonId), eq(pokemonType.generationId, scope.generationId)),
    )
    .orderBy(asc(pokemonType.slot));
}

/** Statistiques de base d'une variété à une génération, dans l'ordre du jeu. */
function selectStats(db: Context["db"], pokemonId: number, generationId: number) {
  return db
    .select({
      identifier: stat.identifier,
      baseStat: pokemonStat.baseStat,
      effort: pokemonStat.effort,
    })
    .from(pokemonStat)
    .innerJoin(stat, eq(stat.id, pokemonStat.statId))
    .where(and(eq(pokemonStat.pokemonId, pokemonId), eq(pokemonStat.generationId, generationId)))
    .orderBy(asc(pokemonStat.statId));
}

/** Fiche d'une variété, pour une génération donnée. */
// Une condition d'évolution peut viser deux objets (utilisé, tenu) : deux jointures sur la même table.
const triggerItemName = alias(itemName, "trigger_item_name");
const heldItemName = alias(itemName, "held_item_name");
const triggerItem = alias(item, "trigger_item");
const heldItem = alias(item, "held_item");
// Conditions d'évolution : une attaque connue et une attaque utilisée, un type d'attaque
// et un type dans l'équipe, un Pokémon d'échange et un Pokémon dans l'équipe.
const usedMoveName = alias(moveName, "used_move_name");
const partyTypeName = alias(typeName, "party_type_name");
const partySpeciesName = alias(speciesName, "party_species_name");

const detail = publicProcedure
  .input(z.object({ identifier: z.string().min(1).max(80), locale, generationId }))
  .handler(async ({ context, input }) => {
    const [entry] = await context.db
      .select({
        id: pokemon.id,
        identifier: pokemon.identifier,
        dexNumber: species.id,
        speciesIdentifier: species.identifier,
        isDefault: pokemon.isDefault,
        name: speciesName.name,
        genus: speciesName.genus,
        height: pokemon.height,
        weight: pokemon.weight,
        baseExperience: pokemon.baseExperience,
        captureRate: species.captureRate,
        genderRate: species.genderRate,
        baseHappiness: species.baseHappiness,
        hatchCounter: species.hatchCounter,
        isBaby: species.isBaby,
        hasGenderDifferences: species.hasGenderDifferences,
        evolutionChainId: species.evolutionChainId,
        isLegendary: species.isLegendary,
        isMythical: species.isMythical,
        speciesId: species.id,
        introducedIn: species.generationId,
        // La source ne répertorie que les variétés par défaut : une forme suit son espèce,
        // une fois apparue (elle a alors un typage).
        isAvailableInGeneration: sql<boolean>`exists (
          select 1
            from staging.pokemon_game_indices game_index
            join pokemon variety on variety.id = game_index.pokemon_id::int
            join version game_version on game_version.id = game_index.version_id::int
            join version_group game_group on game_group.id = game_version.version_group_id
           where variety.species_id = ${species.id}
             and game_group.generation_id = ${input.generationId}
        ) and exists (
          select 1
            from pokemon_type own_type
           where own_type.pokemon_id = ${pokemon.id}
             and own_type.generation_id = ${input.generationId}
        )`,
      })
      .from(pokemon)
      .innerJoin(species, eq(species.id, pokemon.speciesId))
      .innerJoin(
        speciesName,
        and(eq(speciesName.speciesId, species.id), eq(speciesName.language, input.locale)),
      )
      .where(eq(pokemon.identifier, input.identifier))
      .limit(1);

    if (!entry) {
      return null;
    }

    const [
      types,
      stats,
      forms,
      varieties,
      familyCandidates,
      efficacy,
      offensiveEfficacy,
      availableGenerations,
      names,
      descriptions,
      abilities,
      moves,
      eggGroups,
      evolutionConditions,
      encounterSlots,
    ] = await Promise.all([
      selectTypes(context.db, entry.id, input),
      selectStats(context.db, entry.id, input.generationId),
      context.db
        .select({
          id: pokemonForm.id,
          identifier: pokemonForm.identifier,
          formIdentifier: pokemonForm.formIdentifier,
          isDefault: pokemonForm.isDefault,
          isMega: pokemonForm.isMega,
          isBattleOnly: pokemonForm.isBattleOnly,
          introducedIn: versionGroup.generationId,
        })
        .from(pokemonForm)
        .leftJoin(versionGroup, eq(versionGroup.id, pokemonForm.introducedInVersionGroupId))
        .where(
          and(
            eq(pokemonForm.pokemonId, entry.id),
            or(
              isNull(versionGroup.generationId),
              lte(versionGroup.generationId, input.generationId),
            ),
          ),
        )
        .orderBy(asc(pokemonForm.formOrder)),
      context.db
        .select({ id: pokemon.id, identifier: pokemon.identifier, isDefault: pokemon.isDefault })
        .from(pokemon)
        .innerJoin(
          pokemonType,
          and(
            eq(pokemonType.pokemonId, pokemon.id),
            eq(pokemonType.generationId, input.generationId),
            eq(pokemonType.slot, 1),
          ),
        )
        .where(eq(pokemon.speciesId, entry.speciesId))
        .orderBy(asc(pokemon.order), asc(pokemon.id)),
      // Toutes les variétés typées à cette génération, pas seulement celles par défaut :
      // `resolveEvolutionFamily` choisit ensuite celle qui suit la forme consultée.
      context.db
        .select({
          speciesId: species.id,
          speciesIdentifier: species.identifier,
          speciesGeneration: species.generationId,
          speciesOrder: species.order,
          name: speciesName.name,
          evolvesFromSpeciesId: species.evolvesFromSpeciesId,
          pokemonId: pokemon.id,
          identifier: pokemon.identifier,
          isDefault: pokemon.isDefault,
        })
        .from(species)
        .innerJoin(
          speciesName,
          and(eq(speciesName.speciesId, species.id), eq(speciesName.language, input.locale)),
        )
        .innerJoin(pokemon, eq(pokemon.speciesId, species.id))
        .innerJoin(
          pokemonType,
          and(
            eq(pokemonType.pokemonId, pokemon.id),
            eq(pokemonType.generationId, input.generationId),
            eq(pokemonType.slot, 1),
          ),
        )
        .where(
          entry.evolutionChainId === null
            ? eq(species.id, entry.speciesId)
            : eq(species.evolutionChainId, entry.evolutionChainId),
        )
        .orderBy(asc(species.order), asc(species.id), asc(pokemon.order), asc(pokemon.id)),
      context.db
        .select({
          identifier: type.identifier,
          name: typeName.name,
          targetTypeId: typeEfficacy.targetTypeId,
          factor: typeEfficacy.factor,
        })
        .from(typeEfficacy)
        .innerJoin(type, eq(type.id, typeEfficacy.damageTypeId))
        .innerJoin(typeName, and(eq(typeName.typeId, type.id), eq(typeName.language, input.locale)))
        .innerJoin(
          pokemonType,
          and(
            eq(pokemonType.typeId, typeEfficacy.targetTypeId),
            eq(pokemonType.pokemonId, entry.id),
            eq(pokemonType.generationId, input.generationId),
          ),
        )
        .where(eq(typeEfficacy.generationId, input.generationId))
        .orderBy(asc(type.id)),
      context.db
        .select({
          identifier: type.identifier,
          name: typeName.name,
          factor: typeEfficacy.factor,
        })
        .from(typeEfficacy)
        .innerJoin(type, eq(type.id, typeEfficacy.targetTypeId))
        .innerJoin(typeName, and(eq(typeName.typeId, type.id), eq(typeName.language, input.locale)))
        .innerJoin(
          pokemonType,
          and(
            eq(pokemonType.typeId, typeEfficacy.damageTypeId),
            eq(pokemonType.pokemonId, entry.id),
            eq(pokemonType.generationId, input.generationId),
          ),
        )
        .where(eq(typeEfficacy.generationId, input.generationId))
        .orderBy(asc(type.id)),
      context.db
        .select({ id: pokemonType.generationId })
        .from(pokemonType)
        .where(and(eq(pokemonType.pokemonId, entry.id), eq(pokemonType.slot, 1)))
        .orderBy(asc(pokemonType.generationId)),
      context.db
        .select({
          language: speciesName.language,
          name: speciesName.name,
          genus: speciesName.genus,
        })
        .from(speciesName)
        .where(eq(speciesName.speciesId, entry.speciesId))
        .orderBy(asc(speciesName.language)),
      context.db
        .select({
          versionId: speciesFlavorText.versionId,
          flavorText: speciesFlavorText.flavorText,
        })
        .from(speciesFlavorText)
        .where(
          and(
            eq(speciesFlavorText.speciesId, entry.speciesId),
            eq(speciesFlavorText.language, input.locale),
          ),
        )
        .orderBy(asc(speciesFlavorText.versionId)),
      context.db
        .select({
          id: ability.id,
          identifier: ability.identifier,
          name: abilityName.name,
          description: abilityDescription(input.locale, input.generationId),
          slot: pokemonAbility.slot,
          isHidden: pokemonAbility.isHidden,
        })
        .from(pokemonAbility)
        .innerJoin(ability, eq(ability.id, pokemonAbility.abilityId))
        .innerJoin(
          abilityName,
          and(eq(abilityName.abilityId, ability.id), eq(abilityName.language, input.locale)),
        )
        .where(
          and(
            eq(pokemonAbility.pokemonId, entry.id),
            eq(pokemonAbility.generationId, input.generationId),
          ),
        )
        .orderBy(asc(pokemonAbility.slot)),
      context.db
        .select({
          id: move.id,
          identifier: move.identifier,
          name: moveName.name,
          power: moveStat.power,
          pp: moveStat.pp,
          accuracy: moveStat.accuracy,
          priority: moveStat.priority,
          damageClass: moveStat.damageClass,
          typeIdentifier: type.identifier,
          methodId: pokemonMove.methodId,
          level: pokemonMove.level,
          versionGroupId: pokemonMove.versionGroupId,
          description: moveDescription(move.id, input.locale, input.generationId),
        })
        .from(pokemonMove)
        .innerJoin(move, eq(move.id, pokemonMove.moveId))
        .innerJoin(moveName, and(eq(moveName.moveId, move.id), eq(moveName.language, input.locale)))
        // Valeurs de l'attaque dans le jeu où elle est apprise.
        .innerJoin(
          moveStat,
          and(
            eq(moveStat.moveId, pokemonMove.moveId),
            eq(moveStat.versionGroupId, pokemonMove.versionGroupId),
          ),
        )
        .innerJoin(type, eq(type.id, moveStat.typeId))
        .innerJoin(
          versionGroup,
          and(
            eq(versionGroup.id, pokemonMove.versionGroupId),
            eq(versionGroup.generationId, input.generationId),
          ),
        )
        .where(eq(pokemonMove.pokemonId, entry.id))
        .orderBy(asc(pokemonMove.methodId), asc(pokemonMove.level), asc(pokemonMove.order)),
      context.db
        .select({ id: eggGroup.id, identifier: eggGroup.identifier, name: eggGroupName.name })
        .from(pokemonEggGroup)
        .innerJoin(eggGroup, eq(eggGroup.id, pokemonEggGroup.eggGroupId))
        .innerJoin(
          eggGroupName,
          and(eq(eggGroupName.eggGroupId, eggGroup.id), eq(eggGroupName.language, input.locale)),
        )
        .where(eq(pokemonEggGroup.speciesId, entry.speciesId))
        .orderBy(asc(eggGroup.id)),
      context.db
        .select({
          evolvedSpeciesId: pokemonEvolution.evolvedSpeciesId,
          triggerId: pokemonEvolution.triggerId,
          hasTriggerItem: sql<boolean>`${pokemonEvolution.triggerItemId} is not null`,
          triggerItem: triggerItemName.name,
          triggerItemIdentifier: triggerItem.identifier,
          heldItem: heldItemName.name,
          heldItemIdentifier: heldItem.identifier,
          triggerName: evolutionTriggerName.name,
          minimumLevel: pokemonEvolution.minimumLevel,
          minimumHappiness: pokemonEvolution.minimumHappiness,
          minimumBeauty: pokemonEvolution.minimumBeauty,
          minimumAffection: pokemonEvolution.minimumAffection,
          timeOfDay: pokemonEvolution.timeOfDay,
          needsOverworldRain: pokemonEvolution.needsOverworldRain,
          turnUpsideDown: pokemonEvolution.turnUpsideDown,
          location: locationName.name,
          knownMove: moveName.name,
          knownMoveType: typeName.name,
          tradeSpecies: speciesName.name,
          relativePhysicalStats: pokemonEvolution.relativePhysicalStats,
          genderId: pokemonEvolution.genderId,
          partySpecies: partySpeciesName.name,
          partyType: partyTypeName.name,
          needsMultiplayer: pokemonEvolution.needsMultiplayer,
          nearSpecialRock: pokemonEvolution.nearSpecialRock,
          usedMove: usedMoveName.name,
          minimumMoveCount: pokemonEvolution.minimumMoveCount,
          minimumSteps: pokemonEvolution.minimumSteps,
          minimumDamageTaken: pokemonEvolution.minimumDamageTaken,
          generationId: versionGroup.generationId,
          versionGroupId: pokemonEvolution.versionGroupId,
        })
        .from(pokemonEvolution)
        .innerJoin(versionGroup, eq(versionGroup.id, pokemonEvolution.versionGroupId))
        .leftJoin(
          locationName,
          and(
            eq(locationName.locationId, pokemonEvolution.locationId),
            eq(locationName.language, input.locale),
          ),
        )
        .leftJoin(
          moveName,
          and(
            eq(moveName.moveId, pokemonEvolution.knownMoveId),
            eq(moveName.language, input.locale),
          ),
        )
        .leftJoin(
          typeName,
          and(
            eq(typeName.typeId, pokemonEvolution.knownMoveTypeId),
            eq(typeName.language, input.locale),
          ),
        )
        .leftJoin(
          speciesName,
          and(
            eq(speciesName.speciesId, pokemonEvolution.tradeSpeciesId),
            eq(speciesName.language, input.locale),
          ),
        )
        .leftJoin(
          usedMoveName,
          and(
            eq(usedMoveName.moveId, pokemonEvolution.usedMoveId),
            eq(usedMoveName.language, input.locale),
          ),
        )
        .leftJoin(
          partyTypeName,
          and(
            eq(partyTypeName.typeId, pokemonEvolution.partyTypeId),
            eq(partyTypeName.language, input.locale),
          ),
        )
        .leftJoin(
          partySpeciesName,
          and(
            eq(partySpeciesName.speciesId, pokemonEvolution.partySpeciesId),
            eq(partySpeciesName.language, input.locale),
          ),
        )
        .leftJoin(triggerItem, eq(triggerItem.id, pokemonEvolution.triggerItemId))
        .leftJoin(heldItem, eq(heldItem.id, pokemonEvolution.heldItemId))
        .leftJoin(
          triggerItemName,
          and(
            eq(triggerItemName.itemId, pokemonEvolution.triggerItemId),
            eq(triggerItemName.language, input.locale),
          ),
        )
        .leftJoin(
          heldItemName,
          and(
            eq(heldItemName.itemId, pokemonEvolution.heldItemId),
            eq(heldItemName.language, input.locale),
          ),
        )
        .leftJoin(
          evolutionTriggerName,
          and(
            eq(evolutionTriggerName.triggerId, pokemonEvolution.triggerId),
            eq(evolutionTriggerName.language, input.locale),
          ),
        )
        .where(
          entry.evolutionChainId === null
            ? eq(pokemonEvolution.evolvedSpeciesId, entry.speciesId)
            : inArray(
                pokemonEvolution.evolvedSpeciesId,
                context.db
                  .select({ id: species.id })
                  .from(species)
                  .where(eq(species.evolutionChainId, entry.evolutionChainId)),
              ),
        )
        .orderBy(asc(pokemonEvolution.id)),
      context.db
        .select({
          id: encounter.id,
          locationId: location.id,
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
          and(eq(locationName.locationId, location.id), eq(locationName.language, input.locale)),
        )
        .leftJoin(
          locationAreaName,
          and(
            eq(locationAreaName.locationAreaId, locationArea.id),
            eq(locationAreaName.language, input.locale),
          ),
        )
        .leftJoin(
          encounterMethodName,
          and(
            eq(encounterMethodName.methodId, encounter.methodId),
            eq(encounterMethodName.language, input.locale),
          ),
        )
        .innerJoin(version, eq(version.id, encounter.versionId))
        .innerJoin(
          versionGroup,
          and(
            eq(versionGroup.id, version.versionGroupId),
            eq(versionGroup.generationId, input.generationId),
          ),
        )
        .where(eq(encounter.pokemonId, entry.id))
        .orderBy(asc(location.id), asc(encounter.minLevel)),
    ]);

    // Une variété sans typage à cette génération n'y existait pas encore.
    if (types.length === 0) {
      return null;
    }

    const encounters = await selectEncounters(context.db, encounterSlots, input.locale);

    const matchups = new Map<string, { identifier: string; name: string; multiplier: number }>();
    for (const row of efficacy) {
      const current = matchups.get(row.identifier);
      matchups.set(row.identifier, {
        identifier: row.identifier,
        name: row.name,
        multiplier: ((current?.multiplier ?? 1) * row.factor) / 100,
      });
    }

    // En attaque, chaque type du Pokémon frappe séparément : contre une cible
    // de type unique, seul le meilleur des deux multiplicateurs compte.
    const offensiveMatchups = new Map<
      string,
      { identifier: string; name: string; multiplier: number }
    >();
    for (const row of offensiveEfficacy) {
      const current = offensiveMatchups.get(row.identifier);
      offensiveMatchups.set(row.identifier, {
        identifier: row.identifier,
        name: row.name,
        multiplier: Math.max(current?.multiplier ?? 0, row.factor / 100),
      });
    }

    // Chaque stade porte les conditions qui y mènent, pour tracer l'arbre d'évolution.
    const evolutionFamily = resolveEvolutionFamily(familyCandidates, entry).map((stage) => {
      const suffix = formSuffix(stage);

      return {
        speciesId: stage.speciesId,
        pokemonId: stage.pokemonId,
        identifier: stage.identifier,
        name: stage.name,
        formSuffix: suffix,
        evolvesFromSpeciesId: stage.evolvesFromSpeciesId,
        introducedIn: stage.speciesGeneration,
        conditions: conditionsForForm(
          conditionsForGeneration(
            evolutionConditions.filter(
              (condition) => condition.evolvedSpeciesId === stage.speciesId,
            ),
            input.generationId,
          ),
          suffix,
          familyCandidates.some(
            (candidate) =>
              candidate.speciesId === stage.speciesId && isRegionalForm(formSuffix(candidate)),
          ),
        ),
      };
    });

    return {
      ...entry,
      formSuffix: formSuffix(entry),
      varieties,
      evolutionFamily,
      matchups: [...matchups.values()],
      offensiveMatchups: [...offensiveMatchups.values()],
      availableGenerations,
      names,
      descriptions,
      abilities,
      moves,
      eggGroups,
      encounters,
      generationId: input.generationId,
      types,
      stats,
      statTotal: stats.reduce((total, line) => total + line.baseStat, 0),
      forms,
    };
  });

/** Rencontres regroupées, avec les conditions de chaque emplacement et celles possibles par zone. */
async function selectEncounters(
  db: Context["db"],
  slots: Parameters<typeof groupEncounters>[0],
  language: "fr" | "en",
) {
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

/**
 * Aperçu d'une variété pour les cartes au survol : identité, typage,
 * talents et couverture défensive, sans les longues listes de la fiche.
 */
const preview = publicProcedure
  .input(z.object({ identifier: z.string().min(1).max(80), locale, generationId }))
  .handler(async ({ context, input }) => {
    const [entry] = await context.db
      .select({
        id: pokemon.id,
        identifier: pokemon.identifier,
        dexNumber: species.id,
        name: speciesName.name,
        genus: speciesName.genus,
      })
      .from(pokemon)
      .innerJoin(species, eq(species.id, pokemon.speciesId))
      .innerJoin(
        speciesName,
        and(eq(speciesName.speciesId, species.id), eq(speciesName.language, input.locale)),
      )
      .where(eq(pokemon.identifier, input.identifier))
      .limit(1);

    if (!entry) {
      return null;
    }

    const [types, abilities, efficacy] = await Promise.all([
      selectTypes(context.db, entry.id, input),
      context.db
        .select({
          id: ability.id,
          identifier: ability.identifier,
          name: abilityName.name,
          slot: pokemonAbility.slot,
          isHidden: pokemonAbility.isHidden,
        })
        .from(pokemonAbility)
        .innerJoin(ability, eq(ability.id, pokemonAbility.abilityId))
        .innerJoin(
          abilityName,
          and(eq(abilityName.abilityId, ability.id), eq(abilityName.language, input.locale)),
        )
        .where(
          and(
            eq(pokemonAbility.pokemonId, entry.id),
            eq(pokemonAbility.generationId, input.generationId),
          ),
        )
        .orderBy(asc(pokemonAbility.slot)),
      context.db
        .select({
          identifier: type.identifier,
          name: typeName.name,
          factor: typeEfficacy.factor,
        })
        .from(typeEfficacy)
        .innerJoin(type, eq(type.id, typeEfficacy.damageTypeId))
        .innerJoin(typeName, and(eq(typeName.typeId, type.id), eq(typeName.language, input.locale)))
        .innerJoin(
          pokemonType,
          and(
            eq(pokemonType.typeId, typeEfficacy.targetTypeId),
            eq(pokemonType.pokemonId, entry.id),
            eq(pokemonType.generationId, input.generationId),
          ),
        )
        .where(eq(typeEfficacy.generationId, input.generationId))
        .orderBy(asc(type.id)),
    ]);

    // Même règle que la fiche : sans typage à cette génération, la variété n'existait pas.
    if (types.length === 0) {
      return null;
    }

    const matchups = new Map<string, { identifier: string; name: string; multiplier: number }>();
    for (const row of efficacy) {
      const current = matchups.get(row.identifier);
      matchups.set(row.identifier, {
        identifier: row.identifier,
        name: row.name,
        multiplier: ((current?.multiplier ?? 1) * row.factor) / 100,
      });
    }

    return {
      ...entry,
      types,
      abilities,
      matchups: [...matchups.values()],
    };
  });

/**
 * Table des types d'une génération : une ligne par type attaquant, une colonne
 * par type défenseur. La matrice est renvoyée pleine (100 = neutre par défaut)
 * pour que l'affichage n'ait aucune jointure à refaire dans le navigateur.
 */
const typeChart = publicProcedure
  .input(z.object({ locale, generationId }))
  .handler(async ({ context, input }) => {
    const [types, efficacy] = await Promise.all([
      context.db
        .select({ id: type.id, identifier: type.identifier, name: typeName.name })
        .from(type)
        .innerJoin(typeName, and(eq(typeName.typeId, type.id), eq(typeName.language, input.locale)))
        .where(
          and(
            lte(type.generationId, input.generationId),
            // Un type sans aucune ligne d'efficacité (Stellaire) n'a pas de
            // place dans la table : il ferait une ligne et une colonne vides.
            sql`exists (select 1 from ${typeEfficacy}
                         where ${typeEfficacy.generationId} = ${input.generationId}
                           and ${typeEfficacy.damageTypeId} = ${type.id})`,
          ),
        )
        .orderBy(asc(type.id)),
      context.db
        .select({
          damageTypeId: typeEfficacy.damageTypeId,
          targetTypeId: typeEfficacy.targetTypeId,
          factor: typeEfficacy.factor,
        })
        .from(typeEfficacy)
        .where(eq(typeEfficacy.generationId, input.generationId)),
    ]);

    const row = new Map(types.map((entry, index) => [entry.id, index]));
    // Un couple sans ligne d'efficacité (type sans matchup connu) reste neutre.
    const factors = types.map(() => types.map(() => 100));

    for (const line of efficacy) {
      const y = row.get(line.damageTypeId);
      const x = row.get(line.targetTypeId);
      if (y === undefined || x === undefined) continue;
      factors[y][x] = line.factor;
    }

    return { generationId: input.generationId, types, factors };
  });

export const pokedexRouter = { index, reference, detail, preview, typeChart };
