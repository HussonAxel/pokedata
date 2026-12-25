import { readFile } from "node:fs/promises";

import type { Client } from "pg";

import { META_SCHEMA, type SourceInfo, sourceFile } from "./config.ts";
import { CORRECTIONS } from "./corrections.ts";
import { createClient, quoteIdent } from "./db.ts";

/** Langues remontées dans le modèle métier. Voir staging.languages. */
const LANGUAGES = "(5, 'fr'), (9, 'en')";

/**
 * Les tables du domaine, dans l'ordre de dépendance. Vidées en une fois avant
 * reconstruction : le catalogue est dérivé, jamais édité à la main.
 */
const DOMAIN_TABLES = [
  "machine",
  "pokedex_entry",
  "pokedex_version_group",
  "pokedex_name",
  "pokedex",
  "encounter_condition",
  "encounter",
  "encounter_condition_value_name",
  "encounter_condition_value",
  "encounter_method_name",
  "location_area_name",
  "location_area",
  "location_name",
  "location",
  "region_name",
  "region",
  "pokemon_evolution",
  "evolution_trigger_name",
  "berry_flavor",
  "berry",
  "item_flavor_text",
  "item_name",
  "item",
  "item_category_name",
  "item_category",
  "species_flavor_text",
  "pokemon_egg_group",
  "egg_group_name",
  "egg_group",
  "pokemon_move",
  "move_stat",
  "move_effect",
  "move_flavor_text",
  "move_name",
  "move",
  "pokemon_ability",
  "ability_effect",
  "ability_flavor_text",
  "ability_name",
  "ability",
  "pokemon_stat",
  "pokemon_type",
  "pokemon_form_name",
  "pokemon_form",
  "pokemon_name",
  "pokemon",
  "species_name",
  "species",
  "stat",
  "type_efficacy",
  "type_name",
  "type",
  "version",
  "version_group",
  "generation",
];

/**
 * Bornes d'existence d'une variété : la génération de son espèce, corrigée par
 * la plus ancienne version où l'une de ses formes a été introduite. Sans cela,
 * Raichu d'Alola apparaîtrait comme existant en première génération.
 */
const POKEMON_SPAN = `
  pokemon_span as (
    select p.id::int as pokemon_id,
           coalesce(
             (select min(vg.generation_id::int)
                from staging.pokemon_forms f
                join staging.version_groups vg on vg.id = f.introduced_in_version_group_id
               where f.pokemon_id = p.id),
             s.generation_id::int
           ) as from_generation
      from staging.pokemon p
      join staging.pokemon_species s on s.id = p.species_id
  )
`;

/**
 * Noms localisés d'une table PokeAPI, l'anglais servant de repli : les zones et
 * conditions récentes (8G) n'ont souvent aucune traduction française.
 */
const proseWithFallback = (
  target: string,
  ownerColumn: string,
  prose: string,
  proseOwner: string,
) =>
  `insert into ${target} (${ownerColumn}, language, name)
    select distinct on (en.${proseOwner}, l.code)
      en.${proseOwner}::int, l.code, coalesce(nullif(p.name, ''), en.name)
    from staging.${prose} en
    cross join (values ${LANGUAGES}) l(id, code)
    left join staging.${prose} p
      on p.${proseOwner} = en.${proseOwner} and p.local_language_id::int = l.id
    where en.local_language_id = '9' and en.name <> ''`;

/** Mots que la source laisse coupés par une fin de ligne des jeux. */
const SPLIT_WORDS = [
  ["der-nier", "dernier"],
  ["forte-ment", "fortement"],
  ["électro-magnétiques", "électromagnétiques"],
] as const;

/**
 * Texte d'un jeu sur une seule ligne. La source garde les fins de ligne de l'écran, parfois écrites
 * « \n » en toutes lettres, avec des traits d'union conditionnels au milieu des mots.
 */
const gameText = (column: string) => {
  const joined = `regexp_replace(trim(replace(${column}, '\\n', ' ')), '\u00ad[[:space:]]*', '', 'g')`;
  // « Fire- or Water-type » garde son espace : le trait d'union y attend la suite.
  const hyphens = `regexp_replace(${joined}, '([[:alnum:]])-[[:space:]]+(?!(?:or|and|to|et|ou)\\M)([[:alpha:]])', '\\1-\\2', 'g')`;
  return SPLIT_WORDS.reduce(
    (sql, [split, whole]) => `replace(${sql}, '${split}', '${whole}')`,
    `regexp_replace(${hyphens}, '[[:space:]]+', ' ', 'g')`,
  );
};

/** Coquilles de la source dans les noms français de formes. */
const FORM_NAME_TYPOS = [
  ["Noyeau", "Noyau"],
  ["Diagla", "Dialga"],
  ["Calyrex", "Sylveroy"],
] as const;
const withoutTypos = (column: string) =>
  FORM_NAME_TYPOS.reduce(
    (sql, [typo, fixed]) => `replace(${sql}, '${typo}', '${fixed}')`,
    `n.${column}`,
  );

const STEPS: { label: string; sql: string }[] = [
  {
    label: "generation",
    sql: `
      insert into generation (id, identifier)
      select id::int, identifier from staging.generations
    `,
  },
  {
    label: "version_group",
    sql: `
      insert into version_group (id, identifier, generation_id, "order")
      select id::int, identifier, generation_id::int, "order"::int
        from staging.version_groups
    `,
  },
  {
    label: "version",
    sql: `
      insert into version (id, identifier, version_group_id)
      select id::int, identifier, version_group_id::int from staging.versions
    `,
  },
  {
    label: "type",
    sql: `
      insert into type (id, identifier, generation_id)
      select id::int, identifier, generation_id::int
        from staging.types
       where id::int < 10000
    `,
  },
  {
    label: "type_name",
    sql: `
      insert into type_name (type_id, language, name)
      select tn.type_id::int, l.code, tn.name
        from staging.type_names tn
        join (values ${LANGUAGES}) as l(id, code) on l.id = tn.local_language_id::int
       where tn.type_id::int < 10000
    `,
  },
  {
    // Table d'efficacité résolue par génération : une valeur historique
    // s'applique jusqu'à sa génération incluse, au-delà c'est la valeur courante.
    label: "type_efficacy",
    sql: `
      insert into type_efficacy (generation_id, damage_type_id, target_type_id, factor)
      with resolved as (
        select g.id::int as generation_id,
               te.damage_type_id::int as damage_type_id,
               te.target_type_id::int as target_type_id,
               te.damage_factor::int as current_factor,
               (select min(past.generation_id::int)
                  from staging.type_efficacy_past past
                 where past.damage_type_id = te.damage_type_id
                   and past.target_type_id = te.target_type_id
                   and past.generation_id::int >= g.id::int) as past_generation
          from staging.generations g
          cross join staging.type_efficacy te
          join staging.types dt on dt.id = te.damage_type_id and dt.generation_id::int <= g.id::int
          join staging.types tt on tt.id = te.target_type_id and tt.generation_id::int <= g.id::int
      )
      select r.generation_id,
             r.damage_type_id,
             r.target_type_id,
             coalesce(
               (select past.damage_factor::int
                  from staging.type_efficacy_past past
                 where past.damage_type_id::int = r.damage_type_id
                   and past.target_type_id::int = r.target_type_id
                   and past.generation_id::int = r.past_generation),
               r.current_factor
             )
        from resolved r
    `,
  },
  {
    label: "stat",
    sql: `
      insert into stat (id, identifier, is_battle_only)
      select id::int, identifier, is_battle_only = '1' from staging.stats
    `,
  },
  {
    label: "species",
    sql: `
      insert into species (
        id, identifier, generation_id, evolves_from_species_id, evolution_chain_id,
        gender_rate, capture_rate, base_happiness, hatch_counter,
        is_baby, is_legendary, is_mythical, has_gender_differences, "order"
      )
      select id::int,
             identifier,
             generation_id::int,
             nullif(evolves_from_species_id, '')::int,
             nullif(evolution_chain_id, '')::int,
             gender_rate::int,
             capture_rate::int,
             nullif(base_happiness, '')::int,
             nullif(hatch_counter, '')::int,
             is_baby = '1',
             is_legendary = '1',
             is_mythical = '1',
             has_gender_differences = '1',
             nullif("order", '')::int
        from staging.pokemon_species
    `,
  },
  {
    label: "species_name",
    sql: `
      insert into species_name (species_id, language, name, genus)
      select sn.pokemon_species_id::int, l.code, sn.name, nullif(sn.genus, '')
        from staging.pokemon_species_names sn
        -- Japonais ici seulement : la fiche affiche les noms dans les trois langues.
        join (values ${LANGUAGES}, (1, 'ja'), (2, 'ja-roma')) as l(id, code)
          on l.id = sn.local_language_id::int
    `,
  },
  {
    label: "pokemon",
    sql: `
      insert into pokemon (id, identifier, species_id, height, weight, base_experience, is_default, "order")
      select id::int,
             identifier,
             species_id::int,
             nullif(height, '')::int,
             nullif(weight, '')::int,
             nullif(base_experience, '')::int,
             is_default = '1',
             nullif("order", '')::int
        from staging.pokemon
    `,
  },
  {
    // Une variété porte le nom de sa forme par défaut, sauf la variété principale de
    // l'espèce : « Deoxys » et non « Deoxys Forme Normale ». Sans nom complet dans la source,
    // celui de la forme suit celui de l'espèce : « Koraidon Forme de Nage ».
    label: "pokemon_name",
    sql: `
      insert into pokemon_name (pokemon_id, language, name)
      select p.id, sn.language,
             case when p.is_default then sn.name
                  else coalesce(
                    form.name,
                    sn.name || ' (' || replace(replace(p.identifier, s.identifier || '-', ''), '-', ' ') || ')'
                  )
             end
        from pokemon p
        join species s on s.id = p.species_id
        join species_name sn on sn.species_id = p.species_id
        join (values ${LANGUAGES}) l(id, code) on l.code = sn.language
        left join lateral (
          select case
                   when n.pokemon_name = '' then sn.name || ' ' || n.form_name
                   when l.code = 'fr' then ${withoutTypos("pokemon_name")}
                   else n.pokemon_name
                 end as name
            from staging.pokemon_forms f
            join staging.pokemon_form_names n
              on n.pokemon_form_id = f.id and n.local_language_id::int = l.id
           where f.pokemon_id::int = p.id and f.is_default = '1'
             and (n.pokemon_name <> '' or n.form_name <> '')
           limit 1
        ) form on true
    `,
  },
  {
    label: "ability",
    sql: `insert into ability (id, identifier, generation_id)
      select id::int, identifier, nullif(generation_id, '')::int from staging.abilities where id::int < 10000`,
  },
  {
    label: "ability_name",
    sql: `insert into ability_name (ability_id, language, name)
      select n.ability_id::int, l.code, n.name from staging.ability_names n
      join (values ${LANGUAGES}) l(id, code) on l.id = n.local_language_id::int
      where n.ability_id::int < 10000`,
  },
  {
    // `pokemon_abilities_past` se lit emplacement par emplacement : la valeur historique
    // s'applique jusqu'à sa génération incluse, et une valeur vide veut dire que
    // l'emplacement n'existait pas encore. Les talents datent de la troisième
    // génération, les talents cachés de la cinquième.
    label: "pokemon_ability",
    sql: `insert into pokemon_ability (pokemon_id, generation_id, slot, ability_id, is_hidden)
      with ${POKEMON_SPAN},
      current_ability as (
        select pokemon_id::int as pokemon_id, slot::int as slot,
               ability_id::int as ability_id, is_hidden = '1' as is_hidden
          from staging.pokemon_abilities
      ),
      past_ability as (
        select pokemon_id::int as pokemon_id, slot::int as slot,
               nullif(ability_id, '')::int as ability_id, is_hidden = '1' as is_hidden,
               generation_id::int as generation_id
          from staging.pokemon_abilities_past
      ),
      ability_slot as (
        select pokemon_id, slot from current_ability
        union
        select pokemon_id, slot from past_ability
      ),
      resolved as (
        select s.pokemon_id, g.id::int as generation_id, l.slot,
               case when past.pokemon_id is null then c.ability_id else past.ability_id end as ability_id,
               case when past.pokemon_id is null then c.is_hidden else past.is_hidden end as is_hidden
          from pokemon_span s
          join staging.generations g on g.id::int >= greatest(s.from_generation, 3)
          join ability_slot l on l.pokemon_id = s.pokemon_id
          left join current_ability c on c.pokemon_id = l.pokemon_id and c.slot = l.slot
          left join lateral (
            select p.* from past_ability p
             where p.pokemon_id = l.pokemon_id and p.slot = l.slot and p.generation_id >= g.id::int
             order by p.generation_id
             limit 1
          ) past on true
      )
      select pokemon_id, generation_id, slot, ability_id, is_hidden
        from resolved
       where ability_id < 10000 and (not is_hidden or generation_id >= 5)`,
  },
  {
    label: "ability_flavor_text",
    sql: `insert into ability_flavor_text (ability_id, language, version_group_id, flavor_text)
      select f.ability_id::int, l.code, f.version_group_id::int,
        ${gameText("f.flavor_text")}
      from staging.ability_flavor_text f
      join (values ${LANGUAGES}) l(id, code) on l.id = f.language_id::int
      where f.ability_id::int < 10000 and nullif(trim(f.flavor_text), '') is not null`,
  },
  {
    label: "ability_effect",
    sql: `insert into ability_effect (ability_id, language, short_effect, effect)
      select e.ability_id::int, l.code, trim(e.short_effect), trim(e.effect)
      from staging.ability_prose e
      join (values ${LANGUAGES}) l(id, code) on l.id = e.local_language_id::int
      where e.ability_id::int < 10000 and e.short_effect <> '' and e.effect <> ''`,
  },
  {
    label: "move",
    sql: `insert into move (id, identifier, generation_id, type_id, power, pp, accuracy, priority, effect_chance, damage_class)
      select m.id::int, m.identifier, nullif(m.generation_id, '')::int, nullif(m.type_id, '')::int,
        nullif(m.power, '')::int, nullif(m.pp, '')::int, nullif(m.accuracy, '')::int,
        nullif(m.priority, '')::int, nullif(m.effect_chance, '')::int, c.identifier
      from staging.moves m
      left join staging.move_damage_classes c on c.id = m.damage_class_id
      where m.id::int < 10000 and m.type_id::int < 10000`,
  },
  {
    // `move_changelog` donne, colonne par colonne, la valeur d'avant un changement :
    // celle d'un jeu est donc celle du premier changement qui le suit, à défaut la
    // valeur actuelle. Jusqu'à la troisième génération, la catégorie d'une attaque
    // offensive est celle de son type.
    //
    // Malédiction était de type « ??? » jusqu'à la quatrième génération : ce type
    // (id 10001) n'est pas dans le catalogue, elle y garde son type actuel, Spectre.
    label: "move_stat",
    sql: `insert into move_stat (
        move_id, version_group_id, type_id, power, pp, accuracy, priority, effect_chance, damage_class
      )
      with change as (
        select c.move_id::int as move_id, vg."order" as changed_at,
               case when c.type_id::int < 10000 then c.type_id::int end as type_id,
               c.power::int as power, c.pp::int as pp, c.accuracy::int as accuracy,
               c.priority::int as priority, c.effect_chance::int as effect_chance
          from staging.move_changelog c
          join version_group vg on vg.id = c.changed_in_version_group_id::int
      ),
      resolved as (
        select m.id as move_id, vg.id as version_group_id, vg.generation_id,
               coalesce(past.type_id, m.type_id) as type_id,
               coalesce(past.power, m.power) as power,
               coalesce(past.pp, m.pp) as pp,
               coalesce(past.accuracy, m.accuracy) as accuracy,
               coalesce(past.priority, m.priority) as priority,
               coalesce(past.effect_chance, m.effect_chance) as effect_chance,
               m.damage_class
          from move m
          join version_group vg on vg.generation_id >= m.generation_id
          cross join lateral (
            select (array_agg(c.type_id order by c.changed_at) filter (where c.type_id is not null))[1] as type_id,
                   (array_agg(c.power order by c.changed_at) filter (where c.power is not null))[1] as power,
                   (array_agg(c.pp order by c.changed_at) filter (where c.pp is not null))[1] as pp,
                   (array_agg(c.accuracy order by c.changed_at) filter (where c.accuracy is not null))[1] as accuracy,
                   (array_agg(c.priority order by c.changed_at) filter (where c.priority is not null))[1] as priority,
                   (array_agg(c.effect_chance order by c.changed_at) filter (where c.effect_chance is not null))[1] as effect_chance
              from change c
             where c.move_id = m.id and c.changed_at > vg."order"
          ) past
      )
      select r.move_id, r.version_group_id, r.type_id, r.power, r.pp, r.accuracy, r.priority, r.effect_chance,
             case when r.generation_id <= 3 and r.damage_class <> 'status'
                  then type_class.identifier else r.damage_class end
        from resolved r
        join staging.types t on t.id::int = r.type_id
        left join staging.move_damage_classes type_class on type_class.id = t.damage_class_id`,
  },
  {
    label: "move_name",
    sql: `insert into move_name (move_id, language, name)
      select n.move_id::int, l.code, n.name from staging.move_names n
      join (values ${LANGUAGES}) l(id, code) on l.id = n.local_language_id::int
      where n.move_id::int < 10000`,
  },
  {
    label: "move_flavor_text",
    sql: `insert into move_flavor_text (move_id, language, version_group_id, flavor_text)
      select f.move_id::int, l.code, f.version_group_id::int,
        ${gameText("f.flavor_text")}
      from staging.move_flavor_text f
      join (values ${LANGUAGES}) l(id, code) on l.id = f.language_id::int
      join move m on m.id = f.move_id::int
      where nullif(trim(f.flavor_text), '') is not null`,
  },
  {
    // `distinct` : la source répète la ligne de Rafale Écailles.
    label: "move_effect",
    sql: `insert into move_effect (move_id, language, short_effect, effect)
      select distinct m.id::int, l.code, trim(e.short_effect), trim(e.effect)
      from staging.moves m
      join staging.move_effect_prose e on e.move_effect_id = m.effect_id
      join (values ${LANGUAGES}) l(id, code) on l.id = e.local_language_id::int
      join move on move.id = m.id::int
      where e.short_effect <> '' and e.effect <> ''`,
  },
  {
    label: "pokemon_move",
    sql: `insert into pokemon_move (pokemon_id, version_group_id, move_id, method_id, level, "order")
      select pokemon_id::int, version_group_id::int, move_id::int, pokemon_move_method_id::int,
        coalesce(nullif(level, '')::int, 0), min(nullif("order", '')::int)
      from staging.pokemon_moves
      where move_id::int < 10000
      group by 1, 2, 3, 4, 5`,
  },
  {
    label: "egg_group",
    sql: `insert into egg_group (id, identifier) select id::int, identifier from staging.egg_groups`,
  },
  {
    label: "egg_group_name",
    sql: `insert into egg_group_name (egg_group_id, language, name)
      select p.egg_group_id::int, l.code, p.name from staging.egg_group_prose p
      join (values ${LANGUAGES}) l(id, code) on l.id = p.local_language_id::int`,
  },
  {
    label: "pokemon_egg_group",
    sql: `insert into pokemon_egg_group (species_id, egg_group_id)
      select species_id::int, egg_group_id::int from staging.pokemon_egg_groups`,
  },
  {
    label: "species_flavor_text",
    sql: `insert into species_flavor_text (species_id, version_id, language, flavor_text)
      select distinct on (f.species_id, f.version_id, l.code) f.species_id::int, f.version_id::int, l.code,
        ${gameText("f.flavor_text")}
      from staging.pokemon_species_flavor_text f join (values (5, 'fr'), (9, 'en')) l(id, code)
        on l.id = f.language_id::int where f.species_id::int < 10000 order by f.species_id, f.version_id, l.code`,
  },
  {
    label: "evolution_trigger_name",
    sql: `insert into evolution_trigger_name (trigger_id, language, name)
      select p.evolution_trigger_id::int, l.code, p.name from staging.evolution_trigger_prose p
      join (values ${LANGUAGES}) l(id, code) on l.id = p.local_language_id::int`,
  },
  {
    label: "item_category",
    sql: `insert into item_category (id, identifier, pocket_id)
      select id::int, identifier, nullif(pocket_id, '')::int from staging.item_categories`,
  },
  {
    label: "item_category_name",
    sql: `insert into item_category_name (category_id, language, name)
      select p.item_category_id::int, l.code, p.name from staging.item_category_prose p
      join (values ${LANGUAGES}) l(id, code) on l.id = p.local_language_id::int`,
  },
  {
    label: "item",
    sql: `insert into item (id, identifier, category_id, cost)
      select id::int, identifier, nullif(category_id, '')::int, nullif(cost, '')::int
      from staging.items`,
  },
  {
    label: "item_name",
    sql: `insert into item_name (item_id, language, name)
      select n.item_id::int, l.code, n.name from staging.item_names n
      join (values ${LANGUAGES}) l(id, code) on l.id = n.local_language_id::int`,
  },
  {
    label: "item_flavor_text",
    sql: `insert into item_flavor_text (item_id, language, version_group_id, flavor_text)
      select f.item_id::int, l.code, f.version_group_id::int,
        ${gameText("f.flavor_text")}
      from staging.item_flavor_text f
      join (values ${LANGUAGES}) l(id, code) on l.id = f.language_id::int
      where nullif(trim(f.flavor_text), '') is not null`,
  },
  {
    label: "berry",
    sql: `insert into berry (
        id, item_id, firmness, natural_gift_power, natural_gift_type_id, size,
        max_harvest, growth_time, soil_dryness, smoothness
      )
      select b.id::int, b.item_id::int, f.identifier, nullif(b.natural_gift_power, '')::int,
        nullif(b.natural_gift_type_id, '')::int, nullif(b.size, '')::int,
        nullif(b.max_harvest, '')::int, nullif(b.growth_time, '')::int,
        nullif(b.soil_dryness, '')::int, nullif(b.smoothness, '')::int
      from staging.berries b
      left join staging.berry_firmness f on f.id = b.firmness_id`,
  },
  {
    label: "berry_flavor",
    sql: `insert into berry_flavor (berry_id, flavor, potency)
      select f.berry_id::int, lower(n.flavor), f.flavor::int
      from staging.berry_flavors f
      join staging.contest_type_names n
        on n.contest_type_id = f.contest_type_id and n.local_language_id = '9'`,
  },
  {
    label: "pokemon_evolution",
    sql: `insert into pokemon_evolution (
      id, evolved_species_id, trigger_id, version_group_id, minimum_level, minimum_happiness,
      minimum_beauty, minimum_affection, time_of_day, location_id, trigger_item_id, held_item_id,
      known_move_id, known_move_type_id, trade_species_id, relative_physical_stats,
      needs_overworld_rain, turn_upside_down, gender_id, party_species_id, party_type_id,
      needs_multiplayer, near_special_rock, used_move_id, minimum_move_count, minimum_steps,
      minimum_damage_taken, from_pokemon_id, to_pokemon_id, required_form_id, region_id,
      depends_on_nature, percentage_chance
    ) select e.id::int, evolved_species_id::int, nullif(evolution_trigger_id, '')::int,
      nullif(version_group_id, '')::int, nullif(minimum_level, '')::int, nullif(minimum_happiness, '')::int,
      nullif(minimum_beauty, '')::int, nullif(minimum_affection, '')::int, nullif(time_of_day, ''),
      nullif(location_id, '')::int, nullif(trigger_item_id, '')::int, nullif(held_item_id, '')::int,
      nullif(known_move_id, '')::int, nullif(known_move_type_id, '')::int, nullif(trade_species_id, '')::int,
      nullif(relative_physical_stats, '')::int, needs_overworld_rain = '1', turn_upside_down = '1',
      nullif(gender_id, '')::int, nullif(party_species_id, '')::int, nullif(party_type_id, '')::int,
      needs_multiplayer = '1', near_special_rock = '1', nullif(used_move_id, '')::int,
      nullif(minimum_move_count, '')::int, nullif(minimum_steps, '')::int,
      nullif(minimum_damage_taken, '')::int,
      coalesce(required_form.pokemon_id::int, parent.id),
      coalesce(evolved_form.pokemon_id::int, evolved.id),
      required_form.id::int, nullif(region_id, '')::int, nullif(nature_bitmask, '') is not null,
      nullif(percentage_chance, '')::int
      from staging.pokemon_evolution e
      join species s on s.id = e.evolved_species_id::int
      left join pokemon parent on parent.species_id = s.evolves_from_species_id and parent.is_default
      left join pokemon evolved on evolved.species_id = s.id and evolved.is_default
      left join staging.pokemon_forms required_form on required_form.id = e.required_pokemon_form_id
      left join staging.pokemon_forms evolved_form on evolved_form.id = e.evolved_pokemon_form_id`,
  },
  {
    label: "machine",
    sql: `insert into machine (item_id, version_group_id, move_id)
      select item_id::int, version_group_id::int, move_id::int from staging.machines`,
  },
  {
    label: "pokedex",
    sql: `insert into pokedex (id, identifier, is_main_series)
      select id::int, identifier, is_main_series = '1' from staging.pokedexes`,
  },
  {
    label: "pokedex_name",
    // Description seulement dans la langue consultée : un repli anglais mêlerait les langues.
    sql: `insert into pokedex_name (pokedex_id, language, name, description)
      select distinct on (en.pokedex_id, l.code)
        en.pokedex_id::int, l.code, coalesce(nullif(p.name, ''), en.name), nullif(p.description, '')
      from staging.pokedex_prose en
      cross join (values ${LANGUAGES}) l(id, code)
      left join staging.pokedex_prose p
        on p.pokedex_id = en.pokedex_id and p.local_language_id::int = l.id
      where en.local_language_id = '9' and en.name <> ''`,
  },
  {
    label: "pokedex_version_group",
    sql: `insert into pokedex_version_group (pokedex_id, version_group_id)
      select pokedex_id::int, version_group_id::int from staging.pokedex_version_groups`,
  },
  {
    label: "pokedex_entry",
    sql: `insert into pokedex_entry (pokedex_id, species_id, number)
      select pokedex_id::int, species_id::int, pokedex_number::int from staging.pokemon_dex_numbers`,
  },
  {
    label: "region",
    sql: `insert into region (id, identifier) select id::int, identifier from staging.regions`,
  },
  {
    // Orre n'a pas de nom français : il s'écrit comme en anglais.
    label: "region_name",
    sql: proseWithFallback("region_name", "region_id", "region_names", "region_id"),
  },
  {
    label: "location",
    sql: `insert into location (id, identifier, region_id)
      select id::int, identifier, nullif(region_id, '')::int from staging.locations`,
  },
  {
    // Les lieux d'Orre (Colosseum, XD) n'ont qu'un nom anglais.
    label: "location_name",
    sql: proseWithFallback("location_name", "location_id", "location_names", "location_id"),
  },
  {
    label: "location_area",
    sql: `insert into location_area (id, location_id, identifier)
      select id::int, location_id::int, coalesce(nullif(identifier, ''), 'area-' || id) from staging.location_areas`,
  },
  {
    label: "encounter",
    // La source ne mesure pas les taux de Let's Go : tout Pokémon qui se promène y est noté
    // à 100 %, sept espèces d'une même zone comprises. Sans taux connu, on n'en donne pas ;
    // les rencontres fixes, cadeaux et échanges restent certains.
    sql: `insert into encounter (id, pokemon_id, location_area_id, version_id, min_level, max_level, method_id, rarity)
      select e.id::int, e.pokemon_id::int, e.location_area_id::int, e.version_id::int,
        e.min_level::int, e.max_level::int, nullif(s.encounter_method_id, '')::int,
        case when v.identifier like 'lets-go-%' and m.identifier like 'overworld%' then null
          else nullif(s.rarity, '')::int end
      from staging.encounters e
      join staging.versions v on v.id = e.version_id
      left join staging.encounter_slots s on s.id = e.encounter_slot_id
      left join staging.encounter_methods m on m.id = s.encounter_method_id`,
  },
  {
    label: "location_area_name",
    sql: proseWithFallback(
      "location_area_name",
      "location_area_id",
      "location_area_prose",
      "location_area_id",
    ),
  },
  {
    // Les antres Dynamax d'Isolarmure et de Couronneige n'ont qu'un nom anglais, alors que
    // leur lieu est traduit : « Potbottom Desert (Max Den B) » → « Sables de Kudsac (Antre B) ».
    label: "location_area_name (antres)",
    sql: `update location_area_name fr
      set name = replace(replace(fr.name, place_en.name, place_fr.name), 'Max Den', 'Antre')
      from location_area_name en, location_area area, location_name place_en, location_name place_fr
      where fr.language = 'fr' and en.language = 'en'
        and en.location_area_id = fr.location_area_id and en.name = fr.name
        and area.id = fr.location_area_id
        and place_en.location_id = area.location_id and place_en.language = 'en'
        and place_fr.location_id = area.location_id and place_fr.language = 'fr'
        and starts_with(fr.name, place_en.name)`,
  },
  {
    label: "encounter_method_name",
    sql: proseWithFallback(
      "encounter_method_name",
      "method_id",
      "encounter_method_prose",
      "encounter_method_id",
    ),
  },
  {
    label: "encounter_method_name (accents)",
    sql: `update encounter_method_name set name = replace(name, 'Pokemon', 'Pokémon')
      where language = 'fr'`,
  },
  {
    label: "encounter_condition_value",
    // PokeAPI range la météo de l'Épée/Bouclier sous `max-den-rating` : regroupée à part.
    sql: `insert into encounter_condition_value (id, kind, identifier)
      select v.id::int,
        case when v.identifier like 'weather-%' then 'weather' else c.identifier end,
        v.identifier
      from staging.encounter_condition_values v
      join staging.encounter_conditions c on c.id = v.encounter_condition_id`,
  },
  {
    label: "encounter_condition_value_name",
    sql: proseWithFallback(
      "encounter_condition_value_name",
      "value_id",
      "encounter_condition_value_prose",
      "encounter_condition_value_id",
    ),
  },
  {
    // « Give Haunter in a Trade », « Have Skull Fossil in bag » : non traduits, mais leur
    // identifiant désigne un Pokémon ou un objet dont on connaît le nom français.
    label: "encounter_condition_value_name (échanges, objets)",
    sql: `update encounter_condition_value_name fr
      set name = named.name
      from encounter_condition_value_name en, encounter_condition_value v
      join (
        select 'trade-' || p.identifier as identifier, 'En échange de ' || n.name as name
          from pokemon p join pokemon_name n on n.pokemon_id = p.id and n.language = 'fr'
        union all
        select 'item-' || i.identifier, 'Dans le Sac : ' || n.name
          from item i join item_name n on n.item_id = i.id and n.language = 'fr'
      ) named on named.identifier = v.identifier
      where fr.language = 'fr' and en.language = 'en'
        and en.value_id = fr.value_id and en.name = fr.name and v.id = fr.value_id`,
  },
  {
    label: "encounter_condition",
    sql: `insert into encounter_condition (encounter_id, value_id)
      select distinct m.encounter_id::int, m.encounter_condition_value_id::int
      from staging.encounter_condition_value_map m
      join encounter e on e.id = m.encounter_id::int`,
  },
  {
    label: "pokemon_form",
    sql: `
      insert into pokemon_form (
        id, identifier, form_identifier, pokemon_id, introduced_in_version_group_id,
        is_default, is_battle_only, is_mega, form_order, "order"
      )
      select id::int,
             identifier,
             nullif(form_identifier, ''),
             pokemon_id::int,
             nullif(introduced_in_version_group_id, '')::int,
             is_default = '1',
             is_battle_only = '1',
             is_mega = '1',
             nullif(form_order, '')::int,
             nullif("order", '')::int
        from staging.pokemon_forms
    `,
  },
  {
    label: "pokemon_form_name",
    sql: `insert into pokemon_form_name (form_id, language, name)
      select n.pokemon_form_id::int, l.code,
        case when l.code = 'fr' then ${withoutTypos("form_name")} else n.form_name end
      from staging.pokemon_form_names n
      join (values ${LANGUAGES}) l(id, code) on l.id = n.local_language_id::int
      join pokemon_form f on f.id = n.pokemon_form_id::int
      where n.form_name <> ''`,
  },
  {
    // `pokemon_types_past` donne le typage complet d'une génération, pas un
    // correctif partiel : la valeur historique remplace donc tous les slots.
    label: "pokemon_type",
    sql: `
      insert into pokemon_type (pokemon_id, generation_id, slot, type_id)
      with ${POKEMON_SPAN},
      target as (
        select s.pokemon_id, g.id::int as generation_id
          from pokemon_span s
          join staging.generations g on g.id::int >= s.from_generation
      ),
      resolved as (
        select t.pokemon_id,
               t.generation_id,
               (select min(past.generation_id::int)
                  from staging.pokemon_types_past past
                 where past.pokemon_id::int = t.pokemon_id
                   and past.generation_id::int >= t.generation_id) as past_generation
          from target t
      )
      select r.pokemon_id, r.generation_id, past.slot::int, past.type_id::int
        from resolved r
        join staging.pokemon_types_past past
          on past.pokemon_id::int = r.pokemon_id
         and past.generation_id::int = r.past_generation
       where r.past_generation is not null
         and past.type_id::int < 10000
      union all
      select r.pokemon_id, r.generation_id, pt.slot::int, pt.type_id::int
        from resolved r
        join staging.pokemon_types pt on pt.pokemon_id::int = r.pokemon_id
       where r.past_generation is null
         and pt.type_id::int < 10000
    `,
  },
  {
    // Contrairement aux types, `pokemon_stats_past` est un correctif partiel :
    // il ne contient que les statistiques dont la valeur a changé. La résolution
    // se fait donc statistique par statistique, avec repli sur la valeur courante.
    //
    // Le périmètre varie aussi : la première génération avait une statistique
    // `special` unique (id 9), scindée en Spéciale Attaque / Spéciale Défense
    // à partir de la deuxième.
    label: "pokemon_stat",
    sql: `
      insert into pokemon_stat (pokemon_id, generation_id, stat_id, base_stat, effort)
      with ${POKEMON_SPAN},
      target as (
        select s.pokemon_id, g.id::int as generation_id
          from pokemon_span s
          join staging.generations g on g.id::int >= s.from_generation
      ),
      current_stat as materialized (
        select pokemon_id::int as pokemon_id,
               stat_id::int as stat_id,
               base_stat::int as base_stat,
               effort::int as effort
          from staging.pokemon_stats
      ),
      past_stat as materialized (
        select pokemon_id::int as pokemon_id,
               generation_id::int as generation_id,
               stat_id::int as stat_id,
               base_stat::int as base_stat,
               effort::int as effort
          from staging.pokemon_stats_past
      ),
      override as (
        select t.pokemon_id,
               t.generation_id,
               p.stat_id,
               p.base_stat,
               p.effort,
               row_number() over (
                 partition by t.pokemon_id, t.generation_id, p.stat_id
                 order by p.generation_id
               ) as rank
          from target t
          join past_stat p
            on p.pokemon_id = t.pokemon_id
           and p.generation_id >= t.generation_id
      ),
      scope as (
        select g.id::int as generation_id, s.id::int as stat_id
          from staging.generations g
          cross join staging.stats s
         where case
                 when g.id::int = 1 then s.id::int in (1, 2, 3, 6, 9)
                 else s.id::int in (1, 2, 3, 4, 5, 6)
               end
      )
      select t.pokemon_id,
             t.generation_id,
             sc.stat_id,
             coalesce(o.base_stat, c.base_stat),
             coalesce(o.effort, c.effort)
        from target t
        join scope sc on sc.generation_id = t.generation_id
        left join override o
          on o.pokemon_id = t.pokemon_id
         and o.generation_id = t.generation_id
         and o.stat_id = sc.stat_id
         and o.rank = 1
        left join current_stat c
          on c.pokemon_id = t.pokemon_id
         and c.stat_id = sc.stat_id
       where coalesce(o.base_stat, c.base_stat) is not null
    `,
  },
];

/**
 * Source du schéma staging : le cache local de `ingest:fetch`, ou à défaut le
 * dernier import réussi enregistré en base. Ce repli permet de rejouer la
 * transformation seule depuis un conteneur neuf, sans retélécharger les CSV.
 */
async function readSource(client: Client): Promise<Pick<SourceInfo, "sha">> {
  try {
    return JSON.parse(await readFile(sourceFile, "utf8")) as SourceInfo;
  } catch {
    const imported = await client
      .query<{ sha: string }>(
        `select source_sha as sha from ${quoteIdent(META_SCHEMA)}.import_run
          where status = 'done' order by id desc limit 1`,
      )
      .catch(() => null);
    const sha = imported?.rows[0]?.sha;
    if (sha) return { sha };
    throw new Error("Aucune source connue. Lancer `pnpm ingest:fetch` puis `pnpm ingest:stage`.");
  }
}

async function assertStagingLoaded(client: Client) {
  const staged = await client.query<{ count: string }>(
    `select count(*)::text from information_schema.tables where table_schema = 'staging'`,
  );

  if (Number(staged.rows[0]?.count ?? 0) === 0) {
    throw new Error("Le schéma staging est vide. Lancer `pnpm ingest:stage` d'abord.");
  }
}

async function createMetaTable(client: Client) {
  await client.query(`
    create table if not exists ${quoteIdent(META_SCHEMA)}.transform_run (
      id serial primary key,
      source_sha text not null,
      started_at timestamptz not null default now(),
      finished_at timestamptz,
      status text not null default 'running',
      row_counts jsonb,
      error text
    )
  `);
}

/** staging -> modèle métier. Reconstruit intégralement les tables du catalogue. */
export async function runTransform() {
  const client = createClient();
  await client.connect();

  try {
    const source = await readSource(client);
    await assertStagingLoaded(client);
    await createMetaTable(client);

    const run = await client.query<{ id: number }>(
      `insert into ${quoteIdent(META_SCHEMA)}.transform_run (source_sha) values ($1) returning id`,
      [source.sha],
    );
    const runId = run.rows[0]?.id;

    try {
      await client.query("begin");
      await client.query(`truncate table ${DOMAIN_TABLES.join(", ")} cascade`);

      const rowCounts: Record<string, number> = {};

      for (const step of [...STEPS, ...CORRECTIONS]) {
        const result = await client.query(step.sql);
        rowCounts[step.label] = result.rowCount ?? 0;
        console.log(
          `  ${step.label.padEnd(36)} ${String(rowCounts[step.label]).padStart(9)} lignes`,
        );
      }

      await client.query("commit");

      await client.query(
        `update ${quoteIdent(META_SCHEMA)}.transform_run
           set status = 'done', finished_at = now(), row_counts = $2
         where id = $1`,
        [runId, JSON.stringify(rowCounts)],
      );

      const total = Object.values(rowCounts).reduce((sum, count) => sum + count, 0);
      console.log(
        `\nconstruit depuis ${source.sha.slice(0, 7)} : ${total.toLocaleString("fr-FR")} lignes`,
      );
    } catch (error) {
      await client.query("rollback");
      await client.query(
        `update ${quoteIdent(META_SCHEMA)}.transform_run
           set status = 'failed', finished_at = now(), error = $2
         where id = $1`,
        [runId, error instanceof Error ? error.message : String(error)],
      );
      throw error;
    }
  } finally {
    await client.end();
  }
}
