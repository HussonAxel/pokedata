import { relations } from "drizzle-orm";
import { boolean, index, integer, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

/**
 * Catalogue Pokémon, alimenté depuis le schéma `staging` par `pnpm ingest:transform`.
 *
 * Les identifiants sont ceux de PokéAPI/veekun : une seule source alimente le
 * catalogue, et des clés de substitution n'ajouteraient qu'une jointure. Une
 * table de correspondance sera introduite quand une deuxième source d'identifiants
 * arrivera (Showdown, résultats de tournois).
 *
 * Les données qui varient selon l'époque (types, statistiques, table d'efficacité)
 * sont matérialisées par génération : la résolution entre valeur courante et
 * valeurs historiques est faite une fois à l'import, pas à chaque requête.
 */

export const generation = pgTable("generation", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
});

export const versionGroup = pgTable(
  "version_group",
  {
    id: integer("id").primaryKey(),
    identifier: text("identifier").notNull(),
    generationId: integer("generation_id")
      .notNull()
      .references(() => generation.id),
    order: integer("order").notNull(),
  },
  (table) => [index("version_group_generation_idx").on(table.generationId)],
);

export const version = pgTable(
  "version",
  {
    id: integer("id").primaryKey(),
    identifier: text("identifier").notNull(),
    versionGroupId: integer("version_group_id")
      .notNull()
      .references(() => versionGroup.id),
  },
  (table) => [index("version_version_group_idx").on(table.versionGroupId)],
);

export const type = pgTable("type", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
  /** Génération d'introduction du type. */
  generationId: integer("generation_id")
    .notNull()
    .references(() => generation.id),
});

export const typeName = pgTable(
  "type_name",
  {
    typeId: integer("type_id")
      .notNull()
      .references(() => type.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.typeId, table.language] })],
);

/** Table d'efficacité résolue pour chaque génération. 100 = neutre, 0 = immunité. */
export const typeEfficacy = pgTable(
  "type_efficacy",
  {
    generationId: integer("generation_id")
      .notNull()
      .references(() => generation.id),
    damageTypeId: integer("damage_type_id")
      .notNull()
      .references(() => type.id),
    targetTypeId: integer("target_type_id")
      .notNull()
      .references(() => type.id),
    factor: integer("factor").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.generationId, table.damageTypeId, table.targetTypeId] }),
  ],
);

export const stat = pgTable("stat", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
  isBattleOnly: boolean("is_battle_only").notNull(),
});

/** Espèce : l'entrée du Pokédex national. Pikachu, indépendamment de ses formes. */
export const species = pgTable(
  "species",
  {
    id: integer("id").primaryKey(),
    identifier: text("identifier").notNull(),
    generationId: integer("generation_id")
      .notNull()
      .references(() => generation.id),
    evolvesFromSpeciesId: integer("evolves_from_species_id"),
    evolutionChainId: integer("evolution_chain_id"),
    genderRate: integer("gender_rate").notNull(),
    captureRate: integer("capture_rate").notNull(),
    baseHappiness: integer("base_happiness"),
    hatchCounter: integer("hatch_counter"),
    isBaby: boolean("is_baby").notNull(),
    isLegendary: boolean("is_legendary").notNull(),
    isMythical: boolean("is_mythical").notNull(),
    hasGenderDifferences: boolean("has_gender_differences").notNull(),
    order: integer("order"),
  },
  (table) => [
    index("species_generation_idx").on(table.generationId),
    index("species_evolution_chain_idx").on(table.evolutionChainId),
  ],
);

export const speciesName = pgTable(
  "species_name",
  {
    speciesId: integer("species_id")
      .notNull()
      .references(() => species.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
    genus: text("genus"),
  },
  (table) => [
    primaryKey({ columns: [table.speciesId, table.language] }),
    index("species_name_name_idx").on(table.name),
  ],
);

/** Variété : la forme jouable d'une espèce. Pikachu, Raichu d'Alola, Méga-Dracaufeu X. */
export const pokemon = pgTable(
  "pokemon",
  {
    id: integer("id").primaryKey(),
    identifier: text("identifier").notNull(),
    speciesId: integer("species_id")
      .notNull()
      .references(() => species.id),
    height: integer("height"),
    weight: integer("weight"),
    baseExperience: integer("base_experience"),
    isDefault: boolean("is_default").notNull(),
    order: integer("order"),
  },
  (table) => [index("pokemon_species_idx").on(table.speciesId)],
);

/**
 * Nom complet d'une variété : « Raichu d’Alola », « Motisma Lavage », « Méga-Dracaufeu X ».
 * La variété par défaut porte celui de son espèce. C'est ce nom qu'affichent les listes.
 */
export const pokemonName = pgTable(
  "pokemon_name",
  {
    pokemonId: integer("pokemon_id")
      .notNull()
      .references(() => pokemon.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.pokemonId, table.language] })],
);

/** Forme : variante d'une variété, cosmétique ou non. */
export const pokemonForm = pgTable(
  "pokemon_form",
  {
    id: integer("id").primaryKey(),
    identifier: text("identifier").notNull(),
    formIdentifier: text("form_identifier"),
    pokemonId: integer("pokemon_id")
      .notNull()
      .references(() => pokemon.id),
    introducedInVersionGroupId: integer("introduced_in_version_group_id").references(
      () => versionGroup.id,
    ),
    isDefault: boolean("is_default").notNull(),
    isBattleOnly: boolean("is_battle_only").notNull(),
    isMega: boolean("is_mega").notNull(),
    formOrder: integer("form_order"),
    order: integer("order"),
  },
  (table) => [index("pokemon_form_pokemon_idx").on(table.pokemonId)],
);

/** Nom d'une forme seule : « Motif Bleu », « Cape Sable », « B » pour Zarbi. */
export const pokemonFormName = pgTable(
  "pokemon_form_name",
  {
    formId: integer("form_id")
      .notNull()
      .references(() => pokemonForm.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.formId, table.language] })],
);

/** Types d'une variété, résolus pour chaque génération où elle existe. */
export const pokemonType = pgTable(
  "pokemon_type",
  {
    pokemonId: integer("pokemon_id")
      .notNull()
      .references(() => pokemon.id),
    generationId: integer("generation_id")
      .notNull()
      .references(() => generation.id),
    slot: integer("slot").notNull(),
    typeId: integer("type_id")
      .notNull()
      .references(() => type.id),
  },
  (table) => [
    primaryKey({ columns: [table.pokemonId, table.generationId, table.slot] }),
    index("pokemon_type_lookup_idx").on(table.generationId, table.typeId),
  ],
);

/** Statistiques de base, résolues pour chaque génération où la variété existe. */
export const pokemonStat = pgTable(
  "pokemon_stat",
  {
    pokemonId: integer("pokemon_id")
      .notNull()
      .references(() => pokemon.id),
    generationId: integer("generation_id")
      .notNull()
      .references(() => generation.id),
    statId: integer("stat_id")
      .notNull()
      .references(() => stat.id),
    baseStat: integer("base_stat").notNull(),
    effort: integer("effort").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.pokemonId, table.generationId, table.statId] }),
    index("pokemon_stat_lookup_idx").on(table.generationId, table.statId, table.baseStat),
  ],
);

export const ability = pgTable("ability", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
  generationId: integer("generation_id").references(() => generation.id),
});

export const abilityName = pgTable(
  "ability_name",
  {
    abilityId: integer("ability_id")
      .notNull()
      .references(() => ability.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.abilityId, table.language] })],
);

export const abilityFlavorText = pgTable(
  "ability_flavor_text",
  {
    abilityId: integer("ability_id")
      .notNull()
      .references(() => ability.id),
    language: text("language").notNull(),
    versionGroupId: integer("version_group_id")
      .notNull()
      .references(() => versionGroup.id),
    flavorText: text("flavor_text").notNull(),
  },
  (table) => [primaryKey({ columns: [table.abilityId, table.language, table.versionGroupId] })],
);

/**
 * Effet précis d'un talent, rédigé par veekun. Il décrit le fonctionnement actuel, sans
 * historique, et manque pour les plus récents : la description du jeu sert alors de repli.
 */
export const abilityEffect = pgTable(
  "ability_effect",
  {
    abilityId: integer("ability_id")
      .notNull()
      .references(() => ability.id),
    language: text("language").notNull(),
    shortEffect: text("short_effect").notNull(),
    /** Paragraphes séparés par une ligne vide. */
    effect: text("effect").notNull(),
  },
  (table) => [primaryKey({ columns: [table.abilityId, table.language] })],
);

/** Talents, résolus pour chaque génération où la variété existe, à partir de la troisième. */
export const pokemonAbility = pgTable(
  "pokemon_ability",
  {
    pokemonId: integer("pokemon_id")
      .notNull()
      .references(() => pokemon.id),
    generationId: integer("generation_id")
      .notNull()
      .references(() => generation.id),
    abilityId: integer("ability_id")
      .notNull()
      .references(() => ability.id),
    slot: integer("slot").notNull(),
    isHidden: boolean("is_hidden").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.pokemonId, table.generationId, table.slot] }),
    index("pokemon_ability_lookup_idx").on(table.abilityId, table.generationId),
  ],
);

/**
 * Attaque, avec ses valeurs actuelles. Type, puissance, PP, précision et catégorie
 * changent d'un jeu à l'autre : pour les afficher, lire `move_stat`.
 */
export const move = pgTable("move", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
  generationId: integer("generation_id").references(() => generation.id),
  typeId: integer("type_id").references(() => type.id),
  power: integer("power"),
  pp: integer("pp"),
  accuracy: integer("accuracy"),
  priority: integer("priority"),
  effectChance: integer("effect_chance"),
  /** `physical`, `special` ou `status`. */
  damageClass: text("damage_class"),
});

/**
 * Valeurs d'une attaque, résolues pour chaque jeu depuis son introduction. Par jeu
 * et non par génération : Hypnose perd en précision dès Platine, et Let's Go a ses
 * propres valeurs.
 */
export const moveStat = pgTable(
  "move_stat",
  {
    moveId: integer("move_id")
      .notNull()
      .references(() => move.id),
    versionGroupId: integer("version_group_id")
      .notNull()
      .references(() => versionGroup.id),
    typeId: integer("type_id")
      .notNull()
      .references(() => type.id),
    power: integer("power"),
    pp: integer("pp"),
    accuracy: integer("accuracy"),
    priority: integer("priority"),
    effectChance: integer("effect_chance"),
    /** `physical`, `special` ou `status`. */
    damageClass: text("damage_class"),
  },
  (table) => [
    primaryKey({ columns: [table.moveId, table.versionGroupId] }),
    index("move_stat_lookup_idx").on(table.versionGroupId, table.typeId),
  ],
);

export const moveName = pgTable(
  "move_name",
  {
    moveId: integer("move_id")
      .notNull()
      .references(() => move.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.moveId, table.language] })],
);

export const moveFlavorText = pgTable(
  "move_flavor_text",
  {
    moveId: integer("move_id")
      .notNull()
      .references(() => move.id),
    language: text("language").notNull(),
    versionGroupId: integer("version_group_id")
      .notNull()
      .references(() => versionGroup.id),
    flavorText: text("flavor_text").notNull(),
  },
  (table) => [primaryKey({ columns: [table.moveId, table.language, table.versionGroupId] })],
);

/** Effet précis d'une attaque, avec les mêmes limites que `ability_effect`. */
export const moveEffect = pgTable(
  "move_effect",
  {
    moveId: integer("move_id")
      .notNull()
      .references(() => move.id),
    language: text("language").notNull(),
    shortEffect: text("short_effect").notNull(),
    effect: text("effect").notNull(),
  },
  (table) => [primaryKey({ columns: [table.moveId, table.language] })],
);

export const pokemonMove = pgTable(
  "pokemon_move",
  {
    pokemonId: integer("pokemon_id")
      .notNull()
      .references(() => pokemon.id),
    versionGroupId: integer("version_group_id")
      .notNull()
      .references(() => versionGroup.id),
    moveId: integer("move_id")
      .notNull()
      .references(() => move.id),
    methodId: integer("method_id").notNull(),
    level: integer("level").notNull(),
    order: integer("order"),
  },
  (table) => [
    // Le niveau en fait partie : Blizzaroi réapprend Vent Glace au niveau 1 et au niveau 9.
    primaryKey({
      columns: [table.pokemonId, table.versionGroupId, table.moveId, table.methodId, table.level],
    }),
    // « Qui apprend cette attaque ? »
    index("pokemon_move_lookup_idx").on(table.moveId, table.versionGroupId),
  ],
);

export const eggGroup = pgTable("egg_group", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
});

export const eggGroupName = pgTable(
  "egg_group_name",
  {
    eggGroupId: integer("egg_group_id")
      .notNull()
      .references(() => eggGroup.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.eggGroupId, table.language] })],
);

export const pokemonEggGroup = pgTable(
  "pokemon_egg_group",
  {
    speciesId: integer("species_id")
      .notNull()
      .references(() => species.id),
    eggGroupId: integer("egg_group_id")
      .notNull()
      .references(() => eggGroup.id),
  },
  (table) => [primaryKey({ columns: [table.speciesId, table.eggGroupId] })],
);

export const speciesFlavorText = pgTable(
  "species_flavor_text",
  {
    speciesId: integer("species_id")
      .notNull()
      .references(() => species.id),
    versionId: integer("version_id")
      .notNull()
      .references(() => version.id),
    language: text("language").notNull(),
    flavorText: text("flavor_text").notNull(),
  },
  (table) => [primaryKey({ columns: [table.speciesId, table.versionId, table.language] })],
);

export const pokemonEvolution = pgTable("pokemon_evolution", {
  id: integer("id").primaryKey(),
  evolvedSpeciesId: integer("evolved_species_id")
    .notNull()
    .references(() => species.id),
  /**
   * Variété qui évolue et variété obtenue : Miaouss de Galar → Berserkatt, Osselait →
   * Ossatueur d'Alola. La source ne les précise que si ce ne sont pas celles par défaut.
   */
  fromPokemonId: integer("from_pokemon_id").references(() => pokemon.id),
  toPokemonId: integer("to_pokemon_id").references(() => pokemon.id),
  /** Forme exigée au départ, quand elle décide du résultat (Cape Sable de Cheniti). */
  requiredFormId: integer("required_form_id"),
  /** Région où l'évolution a lieu (Osselait en Alola), `null` partout ailleurs. */
  regionId: integer("region_id"),
  triggerId: integer("trigger_id"),
  versionGroupId: integer("version_group_id").references(() => versionGroup.id),
  minimumLevel: integer("minimum_level"),
  minimumHappiness: integer("minimum_happiness"),
  minimumBeauty: integer("minimum_beauty"),
  minimumAffection: integer("minimum_affection"),
  timeOfDay: text("time_of_day"),
  locationId: integer("location_id"),
  triggerItemId: integer("trigger_item_id"),
  heldItemId: integer("held_item_id"),
  knownMoveId: integer("known_move_id"),
  knownMoveTypeId: integer("known_move_type_id"),
  tradeSpeciesId: integer("trade_species_id"),
  relativePhysicalStats: integer("relative_physical_stats"),
  needsOverworldRain: boolean("needs_overworld_rain").notNull(),
  turnUpsideDown: boolean("turn_upside_down").notNull(),
  /** 1 : femelle, 2 : mâle (`genders` de PokéAPI). */
  genderId: integer("gender_id"),
  partySpeciesId: integer("party_species_id"),
  partyTypeId: integer("party_type_id"),
  needsMultiplayer: boolean("needs_multiplayer").notNull().default(false),
  nearSpecialRock: boolean("near_special_rock").notNull().default(false),
  usedMoveId: integer("used_move_id"),
  minimumMoveCount: integer("minimum_move_count"),
  minimumSteps: integer("minimum_steps"),
  minimumDamageTaken: integer("minimum_damage_taken"),
  /** Le résultat dépend de la nature (Salarsen). */
  dependsOnNature: boolean("depends_on_nature").notNull().default(false),
  /** Chances d'obtenir cette évolution plutôt qu'une autre (Chenipotte, Famignol). */
  percentageChance: integer("percentage_chance"),
});

export const evolutionTriggerName = pgTable(
  "evolution_trigger_name",
  {
    triggerId: integer("trigger_id").notNull(),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.triggerId, table.language] })],
);

/** Objet : pierre d'évolution, objet tenu, Bracelet Galanoa. Référencé par les conditions d'évolution. */
export const itemCategory = pgTable("item_category", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
  pocketId: integer("pocket_id"),
});

export const itemCategoryName = pgTable(
  "item_category_name",
  {
    categoryId: integer("category_id")
      .notNull()
      .references(() => itemCategory.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.categoryId, table.language] })],
);

export const item = pgTable("item", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
  categoryId: integer("category_id").references(() => itemCategory.id),
  cost: integer("cost"),
});

export const itemFlavorText = pgTable(
  "item_flavor_text",
  {
    itemId: integer("item_id")
      .notNull()
      .references(() => item.id),
    language: text("language").notNull(),
    versionGroupId: integer("version_group_id")
      .notNull()
      .references(() => versionGroup.id),
    flavorText: text("flavor_text").notNull(),
  },
  (table) => [primaryKey({ columns: [table.itemId, table.language, table.versionGroupId] })],
);

export const berry = pgTable("berry", {
  id: integer("id").primaryKey(),
  itemId: integer("item_id")
    .notNull()
    .references(() => item.id),
  /** `very-soft`, `soft`, `hard`, `very-hard` ou `super-hard`. */
  firmness: text("firmness"),
  naturalGiftPower: integer("natural_gift_power"),
  naturalGiftTypeId: integer("natural_gift_type_id").references(() => type.id),
  /** Taille en millimètres. */
  size: integer("size"),
  maxHarvest: integer("max_harvest"),
  /** Heures par stade de croissance (quatre stades jusqu'à la récolte). */
  growthTime: integer("growth_time"),
  soilDryness: integer("soil_dryness"),
  smoothness: integer("smoothness"),
});

/** Intensité de chaque saveur (`spicy`, `dry`, `sweet`, `bitter`, `sour`). */
export const berryFlavor = pgTable(
  "berry_flavor",
  {
    berryId: integer("berry_id")
      .notNull()
      .references(() => berry.id),
    flavor: text("flavor").notNull(),
    potency: integer("potency").notNull(),
  },
  (table) => [primaryKey({ columns: [table.berryId, table.flavor] })],
);

export const itemName = pgTable(
  "item_name",
  {
    itemId: integer("item_id")
      .notNull()
      .references(() => item.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.itemId, table.language] })],
);

export const region = pgTable("region", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
});

export const regionName = pgTable(
  "region_name",
  {
    regionId: integer("region_id")
      .notNull()
      .references(() => region.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.regionId, table.language] })],
);

export const location = pgTable("location", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
  /** Distingue les lieux homonymes : cinq régions ont une « Route 1 ». */
  regionId: integer("region_id").references(() => region.id),
});

export const locationName = pgTable(
  "location_name",
  {
    locationId: integer("location_id")
      .notNull()
      .references(() => location.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.locationId, table.language] })],
);

export const locationArea = pgTable("location_area", {
  id: integer("id").primaryKey(),
  locationId: integer("location_id")
    .notNull()
    .references(() => location.id),
  identifier: text("identifier").notNull(),
});

/** Nom localisé d'une zone : « Plaine Verdoyante (Antre D) ». Repli sur l'anglais. */
export const locationAreaName = pgTable(
  "location_area_name",
  {
    locationAreaId: integer("location_area_id")
      .notNull()
      .references(() => locationArea.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.locationAreaId, table.language] })],
);

/** Méthode de rencontre localisée : « Raid Dynamax ». Repli sur l'anglais. */
export const encounterMethodName = pgTable(
  "encounter_method_name",
  {
    methodId: integer("method_id").notNull(),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.methodId, table.language] })],
);

/** Valeur de condition de rencontre (météo, moment, avancée du jeu…), groupée par `kind`. */
export const encounterConditionValue = pgTable("encounter_condition_value", {
  id: integer("id").primaryKey(),
  kind: text("kind").notNull(),
  identifier: text("identifier").notNull(),
});

export const encounterConditionValueName = pgTable(
  "encounter_condition_value_name",
  {
    valueId: integer("value_id")
      .notNull()
      .references(() => encounterConditionValue.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.valueId, table.language] })],
);

export const encounter = pgTable(
  "encounter",
  {
    id: integer("id").primaryKey(),
    pokemonId: integer("pokemon_id")
      .notNull()
      .references(() => pokemon.id),
    locationAreaId: integer("location_area_id")
      .notNull()
      .references(() => locationArea.id),
    versionId: integer("version_id")
      .notNull()
      .references(() => version.id),
    minLevel: integer("min_level").notNull(),
    maxLevel: integer("max_level").notNull(),
    methodId: integer("method_id"),
    rarity: integer("rarity"),
  },
  (table) => [
    index("encounter_pokemon_idx").on(table.pokemonId),
    // Conditions possibles d'une zone, pour masquer celles qu'une rencontre couvre toutes.
    index("encounter_location_area_idx").on(table.locationAreaId),
  ],
);

/** Conditions requises par une rencontre : toutes doivent être réunies. */
export const encounterCondition = pgTable(
  "encounter_condition",
  {
    encounterId: integer("encounter_id")
      .notNull()
      .references(() => encounter.id),
    valueId: integer("value_id")
      .notNull()
      .references(() => encounterConditionValue.id),
  },
  (table) => [primaryKey({ columns: [table.encounterId, table.valueId] })],
);

/** Capsule (CT, CS, DT) : l'attaque qu'elle enseigne, qui change selon le jeu. */
export const machine = pgTable(
  "machine",
  {
    itemId: integer("item_id")
      .notNull()
      .references(() => item.id),
    versionGroupId: integer("version_group_id")
      .notNull()
      .references(() => versionGroup.id),
    moveId: integer("move_id")
      .notNull()
      .references(() => move.id),
  },
  (table) => [primaryKey({ columns: [table.itemId, table.versionGroupId] })],
);

/** Pokédex d'une région ou d'un jeu : sa propre numérotation des espèces. */
export const pokedex = pgTable("pokedex", {
  id: integer("id").primaryKey(),
  identifier: text("identifier").notNull(),
  /** Faux pour les numérotations hors série principale (Conquest, Champions). */
  isMainSeries: boolean("is_main_series").notNull(),
});

/** Nom et description localisés d'un Pokédex. Repli sur l'anglais. */
export const pokedexName = pgTable(
  "pokedex_name",
  {
    pokedexId: integer("pokedex_id")
      .notNull()
      .references(() => pokedex.id),
    language: text("language").notNull(),
    name: text("name").notNull(),
    description: text("description"),
  },
  (table) => [primaryKey({ columns: [table.pokedexId, table.language] })],
);

/** Jeux qui utilisent un Pokédex. */
export const pokedexVersionGroup = pgTable(
  "pokedex_version_group",
  {
    pokedexId: integer("pokedex_id")
      .notNull()
      .references(() => pokedex.id),
    versionGroupId: integer("version_group_id")
      .notNull()
      .references(() => versionGroup.id),
  },
  (table) => [primaryKey({ columns: [table.pokedexId, table.versionGroupId] })],
);

/** Numéro d'une espèce dans un Pokédex. */
export const pokedexEntry = pgTable(
  "pokedex_entry",
  {
    pokedexId: integer("pokedex_id")
      .notNull()
      .references(() => pokedex.id),
    speciesId: integer("species_id")
      .notNull()
      .references(() => species.id),
    number: integer("number").notNull(),
  },
  (table) => [primaryKey({ columns: [table.pokedexId, table.speciesId] })],
);

export const speciesRelations = relations(species, ({ one, many }) => ({
  generation: one(generation, {
    fields: [species.generationId],
    references: [generation.id],
  }),
  names: many(speciesName),
  varieties: many(pokemon),
}));

export const speciesNameRelations = relations(speciesName, ({ one }) => ({
  species: one(species, {
    fields: [speciesName.speciesId],
    references: [species.id],
  }),
}));

export const pokemonRelations = relations(pokemon, ({ one, many }) => ({
  species: one(species, {
    fields: [pokemon.speciesId],
    references: [species.id],
  }),
  forms: many(pokemonForm),
  types: many(pokemonType),
  stats: many(pokemonStat),
}));

export const pokemonFormRelations = relations(pokemonForm, ({ one }) => ({
  pokemon: one(pokemon, {
    fields: [pokemonForm.pokemonId],
    references: [pokemon.id],
  }),
}));

export const pokemonTypeRelations = relations(pokemonType, ({ one }) => ({
  pokemon: one(pokemon, {
    fields: [pokemonType.pokemonId],
    references: [pokemon.id],
  }),
  type: one(type, {
    fields: [pokemonType.typeId],
    references: [type.id],
  }),
}));

export const pokemonStatRelations = relations(pokemonStat, ({ one }) => ({
  pokemon: one(pokemon, {
    fields: [pokemonStat.pokemonId],
    references: [pokemon.id],
  }),
  stat: one(stat, {
    fields: [pokemonStat.statId],
    references: [stat.id],
  }),
}));

export const versionGroupRelations = relations(versionGroup, ({ one, many }) => ({
  generation: one(generation, {
    fields: [versionGroup.generationId],
    references: [generation.id],
  }),
  versions: many(version),
}));

export const versionRelations = relations(version, ({ one }) => ({
  versionGroup: one(versionGroup, {
    fields: [version.versionGroupId],
    references: [versionGroup.id],
  }),
}));
