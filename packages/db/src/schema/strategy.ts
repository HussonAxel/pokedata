import { index, integer, jsonb, pgTable, primaryKey, real, text } from "drizzle-orm/pg-core";

/**
 * Données compétitives : statistiques d'usage Smogon (via data.pkmn.cc) et sets
 * d'analyse, chargés par `ingest:strategy`. Dérivées, jamais éditées à la main.
 * Pas de clé étrangère vers `pokemon` : `ingest:transform` vide le catalogue.
 */
export const competitiveFormat = pgTable("competitive_format", {
  /** Identifiant Showdown : `gen9ou`, `gen8vgc2022`. */
  id: text("id").primaryKey(),
  generationId: integer("generation_id").notNull(),
  /** `smogon` (tiers en simple) ou `vgc` (double officiel). */
  mode: text("mode").notNull(),
  name: text("name").notNull(),
  /** Ordre d'affichage dans la génération (Ubers, OU, UU…). */
  order: integer("order").notNull(),
  battles: integer("battles").notNull(),
  /** Mois des statistiques (`2026-11`) ; `null` quand la source ne permet pas de le savoir. */
  period: text("period"),
});

/** Parts d'usage (0..1) par identifiant PokéAPI : objets, attaques, talents, types. */
export type UsageShares = Record<string, number>;

/** Set d'analyse Smogon ; un emplacement peut proposer plusieurs options. */
export type AnalysisSet = {
  moves: (string | string[])[];
  item?: string | string[];
  ability?: string | string[];
  nature?: string | string[];
  teraTypes?: string[];
  evs?: Partial<Record<string, number>> | Partial<Record<string, number>>[];
  ivs?: Partial<Record<string, number>> | Partial<Record<string, number>>[];
};

/** Un Pokémon dans un format : son rang d'usage et ce qu'il joue. */
export const formatPokemon = pgTable(
  "format_pokemon",
  {
    formatId: text("format_id")
      .notNull()
      .references(() => competitiveFormat.id, { onDelete: "cascade" }),
    pokemonId: integer("pokemon_id").notNull(),
    rank: integer("rank").notNull(),
    usage: real("usage").notNull(),
    lead: real("lead"),
    abilities: jsonb("abilities").$type<UsageShares>().notNull(),
    items: jsonb("items").$type<UsageShares>().notNull(),
    moves: jsonb("moves").$type<UsageShares>().notNull(),
    teraTypes: jsonb("tera_types").$type<UsageShares>().notNull(),
    /** Natures et EV : `"Jolly:0/252/4/0/0/252"` (PV/Att/Déf/AtqSp/DéfSp/Vit). */
    spreads: jsonb("spreads").$type<UsageShares>().notNull(),
    /** Part des équipes de ce Pokémon qui jouent aussi l'autre, par id PokéAPI. */
    teammates: jsonb("teammates").$type<Record<string, number>>().notNull(),
    /** Menaces : [id PokéAPI, score, part de KO, part de retraits forcés]. */
    counters: jsonb("counters").$type<[number, number, number, number][]>().notNull(),
    /** Sets d'analyse Smogon par nom de set (vide sans analyse publiée). */
    sets: jsonb("sets").$type<Record<string, AnalysisSet>>().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.formatId, table.pokemonId] }),
    index("format_pokemon_pokemon_idx").on(table.pokemonId),
  ],
);
