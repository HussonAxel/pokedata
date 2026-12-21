import {
  ability,
  abilityName,
  item,
  itemName,
  move,
  moveName,
  moveStat,
  pokemon,
  species,
  speciesName,
  type,
  typeName,
} from "@pokedata/db/schema/catalog";
import { competitiveFormat, formatPokemon } from "@pokedata/db/schema/strategy";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import type { Context } from "../context";
import { abilityDescription } from "../ability-description";
import { identifier, locale, pokemonEntryColumns, withFormSuffix } from "../catalog-input";
import { itemDescription, moveDescription } from "../flavor-text";
import { publicProcedure } from "../index";
import { moveStatAt } from "../move-stat";
import { topDuos } from "../strategy-cores";

/** Mal formé, un format est introuvable, comme un `identifier`. */
const formatId = z
  .string()
  .max(30)
  .regex(/^gen\d[a-z0-9]+$/)
  .catch("");

const formatColumns = {
  id: competitiveFormat.id,
  generationId: competitiveFormat.generationId,
  mode: competitiveFormat.mode,
  name: competitiveFormat.name,
  battles: competitiveFormat.battles,
};

/** Variétés désignées par id, avec leur nom localisé (coéquipiers, menaces, classement). */
async function pokemonEntries(db: Context["db"], ids: number[], language: "fr" | "en") {
  // `inArray` sur une liste vide donne `false` : aucune requête inutile à éviter ici.
  const rows = await db
    .select(pokemonEntryColumns)
    .from(pokemon)
    .innerJoin(species, eq(species.id, pokemon.speciesId))
    .innerJoin(
      speciesName,
      and(eq(speciesName.speciesId, species.id), eq(speciesName.language, language)),
    )
    .where(inArray(pokemon.id, ids));
  return new Map(withFormSuffix(rows).map((row) => [row.id, row]));
}

/**
 * Noms localisés d'identifiants PokéAPI ; « Puissance Cachée Glace » pour `hidden-power-ice`.
 * Descriptions des attaques et talents telles qu'en `generationId`, pour les infobulles.
 */
async function catalogNames(
  db: Context["db"],
  wanted: { items: string[]; moves: string[]; abilities: string[]; types: string[] },
  language: "fr" | "en",
  generationId: number,
) {
  const hiddenPowerTypes = wanted.moves
    .filter((id) => id.startsWith("hidden-power-"))
    .map((id) => id.slice("hidden-power-".length));
  const types = [...new Set([...wanted.types, ...hiddenPowerTypes])];
  const moves = [
    ...new Set([...wanted.moves, ...(hiddenPowerTypes.length ? ["hidden-power"] : [])]),
  ];
  const lookup = async (
    table: typeof item | typeof move | typeof ability | typeof type,
    names: typeof itemName | typeof moveName | typeof abilityName | typeof typeName,
    owner:
      | typeof itemName.itemId
      | typeof moveName.moveId
      | typeof abilityName.abilityId
      | typeof typeName.typeId,
    identifiers: string[],
  ) => {
    if (!identifiers.length) return {} as Record<string, string>;
    const rows = await db
      .select({ identifier: table.identifier, name: names.name })
      .from(table)
      .innerJoin(names, and(eq(owner, table.id), eq(names.language, language)))
      .where(inArray(table.identifier, identifiers));
    return Object.fromEntries(rows.map((row) => [row.identifier, row.name]));
  };

  const [itemNames, moveNames, abilityNames, typeNames, moveTypeRows, abilityRows, itemRows] =
    await Promise.all([
      lookup(item, itemName, itemName.itemId, wanted.items),
      lookup(move, moveName, moveName.moveId, moves),
      lookup(ability, abilityName, abilityName.abilityId, wanted.abilities),
      lookup(type, typeName, typeName.typeId, types),
      moves.length
        ? db
            .select({
              identifier: move.identifier,
              type: type.identifier,
              description: moveDescription(move.id, language, generationId),
            })
            .from(move)
            .innerJoin(moveStat, moveStatAt(generationId))
            .innerJoin(type, eq(type.id, moveStat.typeId))
            .where(inArray(move.identifier, moves))
        : [],
      wanted.abilities.length
        ? db
            .select({
              identifier: ability.identifier,
              description: abilityDescription(language, generationId),
            })
            .from(ability)
            .where(inArray(ability.identifier, wanted.abilities))
        : [],
      wanted.items.length
        ? db
            .select({
              identifier: item.identifier,
              description: itemDescription(item.id, language, generationId),
            })
            .from(item)
            .where(inArray(item.identifier, wanted.items))
        : [],
    ]);
  // Type de chaque attaque, pour la teinter comme son type.
  const moveTypes: Record<string, string> = Object.fromEntries(
    moveTypeRows.map((row) => [row.identifier, row.type]),
  );
  const descriptions = (rows: { identifier: string; description: string | null }[]) =>
    Object.fromEntries(
      rows.flatMap((row) => (row.description ? [[row.identifier, row.description]] : [])),
    ) as Record<string, string>;
  const moveDescriptions = descriptions(moveTypeRows);
  for (const typeId of hiddenPowerTypes) {
    moveNames[`hidden-power-${typeId}`] =
      `${moveNames["hidden-power"] ?? "Hidden Power"} ${typeNames[typeId] ?? typeId}`;
    moveTypes[`hidden-power-${typeId}`] = typeId;
    const hiddenPower = moveDescriptions["hidden-power"];
    if (hiddenPower) moveDescriptions[`hidden-power-${typeId}`] = hiddenPower;
  }
  return {
    items: itemNames,
    moves: moveNames,
    abilities: abilityNames,
    types: typeNames,
    moveTypes,
    moveDescriptions,
    abilityDescriptions: descriptions(abilityRows),
    itemDescriptions: descriptions(itemRows),
  };
}

/** Tous les formats chargés, du plus récent au plus ancien. */
const formats = publicProcedure.handler(({ context }) =>
  context.db
    .select(formatColumns)
    .from(competitiveFormat)
    .orderBy(desc(competitiveFormat.generationId), asc(competitiveFormat.order)),
);

/** Classement d'usage d'un format et ses duos les plus joués. */
const usage = publicProcedure
  .input(z.object({ formatId, locale }))
  .handler(async ({ context, input }) => {
    const [format] = await context.db
      .select(formatColumns)
      .from(competitiveFormat)
      .where(eq(competitiveFormat.id, input.formatId));
    if (!format) return null;

    const rows = await context.db
      .select({
        pokemonId: formatPokemon.pokemonId,
        rank: formatPokemon.rank,
        usage: formatPokemon.usage,
        teammates: formatPokemon.teammates,
      })
      .from(formatPokemon)
      .where(eq(formatPokemon.formatId, input.formatId))
      .orderBy(asc(formatPokemon.rank));
    const entries = await pokemonEntries(
      context.db,
      rows.map((row) => row.pokemonId),
      input.locale,
    );

    return {
      format,
      entries: rows.flatMap(({ pokemonId, rank, usage }) => {
        const entry = entries.get(pokemonId);
        return entry ? [{ ...entry, rank, usage }] : [];
      }),
      duos: topDuos(rows),
    };
  });

/** Formats où une variété est classée, pour choisir celui à analyser. */
const pokemonFormats = publicProcedure
  .input(z.object({ identifier }))
  .handler(({ context, input }) =>
    context.db
      .select({ ...formatColumns, rank: formatPokemon.rank, usage: formatPokemon.usage })
      .from(formatPokemon)
      .innerJoin(competitiveFormat, eq(competitiveFormat.id, formatPokemon.formatId))
      .innerJoin(pokemon, eq(pokemon.id, formatPokemon.pokemonId))
      .where(eq(pokemon.identifier, input.identifier))
      .orderBy(desc(competitiveFormat.generationId), asc(competitiveFormat.order)),
  );

const flat = (value: unknown): string[] =>
  Array.isArray(value) ? value.flatMap(flat) : typeof value === "string" ? [value] : [];

/** Analyse d'une variété dans un format : sets, options jouées, coéquipiers, menaces. */
const analysis = publicProcedure
  .input(z.object({ formatId, identifier, locale }))
  .handler(async ({ context, input }) => {
    const [row] = await context.db
      .select({ format: formatColumns, entry: formatPokemon })
      .from(formatPokemon)
      .innerJoin(competitiveFormat, eq(competitiveFormat.id, formatPokemon.formatId))
      .innerJoin(pokemon, eq(pokemon.id, formatPokemon.pokemonId))
      .where(
        and(eq(formatPokemon.formatId, input.formatId), eq(pokemon.identifier, input.identifier)),
      );
    if (!row) return null;

    const { entry } = row;
    const sets = Object.values(entry.sets);
    const [names, others] = await Promise.all([
      catalogNames(
        context.db,
        {
          items: [...Object.keys(entry.items), ...sets.flatMap((set) => flat(set.item))],
          moves: [...Object.keys(entry.moves), ...sets.flatMap((set) => flat(set.moves))],
          abilities: [...Object.keys(entry.abilities), ...sets.flatMap((set) => flat(set.ability))],
          types: [...Object.keys(entry.teraTypes), ...sets.flatMap((set) => flat(set.teraTypes))],
        },
        input.locale,
        row.format.generationId,
      ),
      pokemonEntries(
        context.db,
        [...Object.keys(entry.teammates).map(Number), ...entry.counters.map(([id]) => id)],
        input.locale,
      ),
    ]);

    const [self] = (await pokemonEntries(context.db, [entry.pokemonId], input.locale)).values();

    return {
      format: row.format,
      pokemon: self ?? null,
      rank: entry.rank,
      usage: entry.usage,
      lead: entry.lead,
      abilities: entry.abilities,
      items: entry.items,
      moves: entry.moves,
      teraTypes: entry.teraTypes,
      spreads: entry.spreads,
      sets: entry.sets,
      names,
      teammates: Object.entries(entry.teammates)
        .sort((a, b) => b[1] - a[1])
        .flatMap(([id, share]) => {
          const other = others.get(Number(id));
          return other ? [{ ...other, share }] : [];
        }),
      counters: entry.counters.flatMap(([id, score, ko, switched]) => {
        const other = others.get(id);
        return other ? [{ ...other, score, ko, switched }] : [];
      }),
    };
  });

export const strategyRouter = { formats, usage, pokemonFormats, analysis };
