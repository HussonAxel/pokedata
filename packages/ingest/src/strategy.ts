import type { Client } from "pg";

import { createClient } from "./db.ts";
import { SHOWDOWN_FORM_IDS } from "./showdown-forms.ts";
import {
  formatSource,
  publishedFormats,
  type Format,
  type MonthIndex,
} from "./strategy-formats.ts";

const STATS_URL = "https://data.pkmn.cc/stats";
const SETS_URL = "https://pkmn.github.io/smogon/data/sets";
/** Mois retenu pour chaque format de `STATS_URL`, qui ne le publie pas lui-même. */
const MONTHS_URL = "https://raw.githubusercontent.com/pkmn/smogon/main/smogon/latest.json";

/** Formats téléchargés à la fois : quelques Mo chacun, sans noyer les serveurs qui les offrent. */
const PARALLEL_DOWNLOADS = 6;

// Mêmes coupes que pkmnteambuilder : assez pour l'affichage, sans traîner la longue traîne.
const MIN_USAGE = 0.001;
const MIN_BUILD_USAGE = 0.005;
const TOP_OPTIONS = 6;
const TOP_MOVES = 10;
const TOP_SPREADS = 15;
const TOP_TEAMMATES = 10;
const TOP_COUNTERS = 10;

type Shares = Record<string, number>;
type WeightedShare = { raw: number; real: number; weighted: number };
type PokemonStats = {
  usage: WeightedShare;
  lead?: WeightedShare;
  abilities?: Shares;
  items?: Shares;
  moves?: Shares;
  teraTypes?: Shares;
  spreads?: Shares;
  teammates?: Shares;
  counters?: Record<string, [number, number, number]>;
};
type AnalysisSet = Record<string, unknown> & { moves?: unknown[] };

const round = (n: number) => Math.round(n * 10000) / 10000;

// Noms Showdown que PokéAPI orthographie autrement.
const ID_ALIASES: Record<string, string> = {
  "vise-grip": "vice-grip",
  "pretty-feather": "pretty-wing",
  leek: "stick",
  "meowstic-f-mega": "meowstic-female-mega",
};

/** « King's Rock » -> `kings-rock` : identifiant PokéAPI d'un nom anglais (Showdown). */
export function toIdentifier(name: string) {
  const id = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[.'’:%,()]/g, "")
    .trim()
    .replace(/\s+/g, "-");
  // Cristaux Z : PokéAPI distingue l'objet tenu de l'objet du sac.
  return ID_ALIASES[id] ?? (id.endsWith("ium-z") ? `${id}--held` : id);
}

/** Les `n` meilleures parts, clés converties en identifiants PokéAPI. */
function top(shares: Shares | undefined, n: number, key: (name: string) => string = toIdentifier) {
  return Object.fromEntries(
    Object.entries(shares ?? {})
      .filter(([name]) => name !== "Nothing" && name !== "")
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([name, share]) => [key(name), round(share)]),
  );
}

/** Convertit les noms d'un set d'analyse (y compris les alternatives) en identifiants. */
function convertSet(set: AnalysisSet) {
  const ids = (value: unknown): unknown =>
    Array.isArray(value) ? value.map(ids) : typeof value === "string" ? toIdentifier(value) : value;
  return {
    moves: (set.moves ?? []).map(ids),
    item: ids(set.item),
    ability: ids(set.ability),
    nature: set.nature,
    teraTypes: set.teratypes === undefined ? undefined : [set.teratypes].flat().map(ids),
    evs: set.evs,
    ivs: set.ivs,
  };
}

/**
 * Sets d'analyse d'un Pokémon. Pokémon Champions range ceux d'une Méga-Évolution avec son espèce :
 * on garde alors ceux qui portent la Méga-Gemme de cette Méga.
 */
export function setsOf(
  name: string,
  items: Shares | undefined,
  sets: Record<string, Record<string, AnalysisSet>>,
) {
  const [species = name, mega] = name.split("-Mega");
  if (sets[name] || mega === undefined) return sets[name] ?? {};
  return Object.fromEntries(
    Object.entries(sets[species] ?? {}).filter(([, set]) =>
      [set.item].flat().some((item) => typeof item === "string" && items?.[item] !== undefined),
    ),
  );
}

/**
 * Nom d'espèce Showdown -> id PokéAPI : forme connue, variété, forme par défaut de l'espèce,
 * puis espèce de base pour les formes que PokéAPI ne sépare pas (Arceus-Fire, Silvally-Water).
 * shortcut: ces formes partagent alors une ligne (la mieux classée gagne) ; à séparer si un
 * format en joue plusieurs.
 */
async function speciesResolver(client: Client) {
  const { rows } = await client.query<{
    id: number;
    identifier: string;
    species: string;
    is_default: boolean;
  }>(
    `select p.id, p.identifier, s.identifier as species, p.is_default
       from pokemon p join species s on s.id = p.species_id`,
  );
  const byIdentifier = new Map(rows.map((row) => [row.identifier, row.id]));
  const bySpecies = new Map(
    rows.filter((row) => row.is_default).map((row) => [row.species, row.id]),
  );

  return (name: string) => {
    const id = toIdentifier(name);
    return (
      SHOWDOWN_FORM_IDS[name] ??
      byIdentifier.get(id) ??
      bySpecies.get(id) ??
      bySpecies.get(toIdentifier(name.split("-")[0]!))
    );
  };
}

async function fetchJson<T>(url: string): Promise<T | undefined> {
  const response = await fetch(url);
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`${url} : HTTP ${response.status}`);
  return (await response.json()) as T;
}

type FormatRow = Format & { period: string | null; battles: number; pokemon: object[] };

/** Télécharge un format et le met en forme pour `competitive_format` et `format_pokemon`. */
async function loadFormat(
  format: Format,
  months: MonthIndex,
  pokemonId: (name: string) => number | undefined,
): Promise<FormatRow> {
  const [stats, sets = {}] = await Promise.all([
    fetchJson<{ battles: number; pokemon: Record<string, PokemonStats> }>(
      `${STATS_URL}/${format.id}.json`,
    ),
    // Les analyses de Pokémon Champions ne portent pas de génération : `championsou`.
    fetchJson<Record<string, Record<string, AnalysisSet>>>(
      `${SETS_URL}/${format.id.replace("gen9champions", "champions")}.json`,
    ),
  ]);
  if (!stats) throw new Error(`${format.id} : annoncé par l'index mais absent`);

  const battles = Number(stats.battles);
  const { period, regulation } = formatSource(format, battles, months);
  const ranked = Object.entries(stats.pokemon)
    .filter(([, entry]) => entry.usage.weighted >= MIN_USAGE)
    .sort((a, b) => b[1].usage.weighted - a[1].usage.weighted);
  const rows = new Map<number, object>();

  ranked.forEach(([name, entry], index) => {
    const id = pokemonId(name);
    // Deux noms Showdown pour une même variété (formes cosmétiques) : on garde le mieux classé.
    if (id === undefined || rows.has(id)) return;
    const detailed = entry.usage.weighted >= MIN_BUILD_USAGE;
    const teammateId = (other: string) => String(pokemonId(other) ?? 0);

    rows.set(id, {
      format_id: format.id,
      pokemon_id: id,
      rank: index + 1,
      usage: round(entry.usage.weighted),
      lead: entry.lead ? round(entry.lead.weighted) : null,
      abilities: detailed ? top(entry.abilities, TOP_OPTIONS) : {},
      items: detailed ? top(entry.items, TOP_OPTIONS) : {},
      moves: detailed ? top(entry.moves, TOP_MOVES) : {},
      tera_types: detailed ? top(entry.teraTypes, TOP_OPTIONS) : {},
      spreads: detailed ? top(entry.spreads, TOP_SPREADS, (spread) => spread) : {},
      teammates: Object.fromEntries(
        Object.entries(top(entry.teammates, TOP_TEAMMATES, teammateId)).filter(
          ([key]) => key !== "0",
        ),
      ),
      // Score Smogon des « checks & counters » : part de KO ou de retraits forcés, moins
      // 4 écarts-types pour ne pas classer les rencontres rares.
      counters: detailed
        ? Object.entries(entry.counters ?? {})
            .filter(([, [n]]) => n >= 10)
            .map(([other, [n, ko, sw]]) => {
              const p = ko + sw;
              return [pokemonId(other), p - 4 * Math.sqrt((p * (1 - p)) / n), ko, sw] as const;
            })
            .filter(([other]) => other !== undefined)
            .sort((a, b) => b[1] - a[1])
            .slice(0, TOP_COUNTERS)
            .map(([other, score, ko, sw]) => [other, round(score), round(ko), round(sw)])
        : [],
      sets: Object.fromEntries(
        Object.entries(setsOf(name, entry.items, sets)).map(([setName, set]) => [
          setName,
          convertSet(set),
        ]),
      ),
    });
  });

  return {
    ...format,
    // Une même année de VGC enchaîne plusieurs régulations : dire laquelle est décrite.
    name: regulation ? `${format.name} (rég. ${regulation})` : format.name,
    period,
    battles,
    pokemon: [...rows.values()],
  };
}

/** Charge les statistiques d'usage et les sets d'analyse de chaque format. */
export async function runStrategy() {
  const client = createClient();
  await client.connect();

  try {
    const resolve = await speciesResolver(client);
    const unresolved = new Set<string>();
    const pokemonId = (name: string) => {
      const id = resolve(name);
      if (id === undefined) unresolved.add(name);
      return id;
    };

    const [index, months] = await Promise.all([
      fetchJson<Record<string, unknown>>(`${STATS_URL}/index.json`),
      fetchJson<MonthIndex>(MONTHS_URL),
    ]);
    const formats = publishedFormats(
      Object.keys(index ?? {}).map((file) => file.replace(/\.json$/, "")),
    );
    // L'import remplace tout : un index vide ou renommé ne doit pas vider les tables.
    if (!formats.length) throw new Error("Aucun format publié : l'index a probablement changé.");

    // Tout est téléchargé avant d'écrire : `truncate` bloque les lectures jusqu'au `commit`.
    const rows: FormatRow[] = [];
    for (let start = 0; start < formats.length; start += PARALLEL_DOWNLOADS) {
      const batch = await Promise.all(
        formats
          .slice(start, start + PARALLEL_DOWNLOADS)
          .map((format) => loadFormat(format, months ?? {}, pokemonId)),
      );
      rows.push(...batch);
      for (const { id, period, pokemon } of batch) {
        console.log(
          `  ${id.padEnd(34)} ${period ?? "mois ?"}  ${String(pokemon.length).padStart(4)} Pokémon`,
        );
      }
    }

    await client.query("begin");
    await client.query("truncate table format_pokemon, competitive_format");
    const order = new Map<number, number>();
    for (const row of rows) {
      const position = (order.get(row.generation) ?? 0) + 1;
      order.set(row.generation, position);
      await client.query(
        `insert into competitive_format (id, generation_id, mode, name, "order", battles, period)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [row.id, row.generation, row.mode, row.name, position, row.battles, row.period],
      );
      await client.query(
        `insert into format_pokemon
         select * from jsonb_populate_recordset(null::format_pokemon, $1::jsonb)`,
        [JSON.stringify(row.pokemon)],
      );
    }
    await client.query("commit");

    if (unresolved.size) {
      console.warn(`Noms Showdown sans variété PokéAPI : ${[...unresolved].sort().join(", ")}`);
    }
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    await client.end();
  }
}
