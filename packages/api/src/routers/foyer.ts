import { foyerSave } from "@pokedata/db/schema/foyer";
import { env } from "@pokedata/env/server";
import {
  BUILDING_IDS,
  POKEMON_TYPES,
  RESOURCE_IDS,
  SAVE_VERSION,
  migrateSave,
  type GameState,
  type Species,
} from "@pokedata/game";
import { ORPCError } from "@orpc/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import type { Context } from "../context";
import { protectedProcedure } from "../index";

/*
 * Le Foyer est un jeu privé : il demande une session ET une adresse présente dans
 * FOYER_ALLOWED_EMAILS. Sans liste, il n'est ouvert qu'en développement.
 */
export function canPlayFoyer(email: string | null | undefined): boolean {
  const list = env.FOYER_ALLOWED_EMAILS?.split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (!list?.length) return env.NODE_ENV === "development";
  return !!email && list.includes(email.toLowerCase());
}

const foyerProcedure = protectedProcedure.use(({ context, next }) => {
  if (!canPlayFoyer(context.session.user.email)) {
    throw new ORPCError("FORBIDDEN", { message: "Le Foyer est réservé à ses joueurs." });
  }
  return next();
});

/** Identifiant d'un bâtiment placé : le type (« orchard ») ou un exemplaire (« orchard-2 »). */
const buildingId = z
  .string()
  .regex(/^[a-z]+(-\d+)?$/)
  .max(24);
const buildingKind = z.enum([...BUILDING_IDS, "center", "daycare"]);
const pokemonTypeSchema = z.enum(POKEMON_TYPES);
const count = z.number().finite().min(0);
const nodeKind = z.enum(["wild", "elite", "gather", "camp", "treasure", "event", "boss"]);

/** Forme d'une sauvegarde : refuse tout ce que le jeu ne saurait pas relire. */
const gameStateSchema = z.object({
  version: z.literal(SAVE_VERSION),
  resources: z.object(Object.fromEntries(RESOURCE_IDS.map((id) => [id, count])) as never),
  mons: z
    .array(
      z.object({
        uid: z.number().int().positive(),
        speciesId: z.number().int().positive(),
        job: buildingId.nullable(),
        level: z.number().int().min(1).max(100),
        xp: z.number().int().min(0),
        stamina: z.number().min(0).max(1),
        resting: z.boolean(),
        nature: z.string().max(20),
        abilitySlot: z.number().int().min(0).max(2),
        shiny: z.boolean(),
      }),
    )
    .max(5000),
  buildings: z.record(buildingId, z.number().int().min(1).max(100)),
  domain: z.object({
    placed: z
      .array(
        z.object({
          id: buildingId,
          kind: buildingKind,
          x: z.number().int().min(0).max(200),
          y: z.number().int().min(0).max(200),
        }),
      )
      .max(80),
    plots: z.array(z.number().int().min(0).max(99)).max(100),
    nextId: z.number().int().positive(),
  }),
  caught: z.array(z.number().int().positive()).max(2000),
  seen: z.array(z.number().int().positive()).max(2000),
  regions: z.array(z.number().int().min(1).max(9)).max(9),
  run: z
    .object({
      region: z.number().int().min(1).max(9),
      nodes: z
        .array(
          z.object({
            id: z.number().int().min(0),
            layer: z.number().int().min(0),
            kind: nodeKind,
            next: z.array(z.number().int().min(0)).max(8),
          }),
        )
        .max(60),
      position: z.number().int().min(0).nullable(),
      visited: z.array(z.number().int().min(0)).max(60),
      team: z
        .array(
          z.object({
            uid: z.number().int().positive(),
            hp: z.number().min(0).max(1),
            job: buildingId.nullable().default(null),
          }),
        )
        .max(6),
      loot: z.partialRecord(z.enum(RESOURCE_IDS), count),
      captured: z.array(z.number().int().positive()).max(60),
      status: z.enum(["active", "won", "lost"]),
      pending: z
        .object({ nodeId: z.number().int().min(0), eventId: z.string().max(40) })
        .nullable()
        .default(null),
      encounter: z
        .object({
          nodeId: z.number().int().min(0),
          speciesId: z.number().int().positive(),
          level: z.number().int().min(1).max(100),
          battle: z
            .object({
              seed: z.tuple([
                z.number().int(),
                z.number().int(),
                z.number().int(),
                z.number().int(),
              ]),
              choices: z.array(z.tuple([z.enum(["p1", "p2"]), z.string().max(40)])).max(2000),
            })
            .nullable(),
        })
        .nullable()
        .default(null),
      // Le journal est réaffiché tel quel : sa forme exacte n'engage pas la partie.
      log: z
        .array(z.looseObject({ nodeId: z.number(), kind: nodeKind, title: z.string() }))
        .max(60),
    })
    .nullable(),
  clears: z.record(z.string(), z.number().int().min(0)),
  rituals: z.array(z.number().int().positive()).max(200),
  missions: z.object({
    points: z.number().int().min(0),
    board: z
      .array(
        z.object({
          id: z.number().int(),
          kind: z.enum(["deliver", "explore", "capture", "guardian"]),
          clientId: z.number().int().positive(),
          region: z.number().int().min(1).max(9),
          cost: z.partialRecord(z.enum(RESOURCE_IDS), count).optional(),
          layer: z.number().int().min(0).optional(),
          type: pokemonTypeSchema.optional(),
          reward: z.partialRecord(z.enum(RESOURCE_IDS), count),
          points: z.number().int().min(0),
          keyItem: z.string().max(40).optional(),
        }),
      )
      .max(10),
    keyItems: z.array(z.string().max(40)).max(100),
    log: z.array(z.string().max(300)).max(20),
    nextId: z.number().int().positive(),
  }),
  daycare: z.object({
    parents: z.array(z.number().int().positive()).max(2),
    progress: z.number().min(0),
    eggs: z
      .array(
        z.object({
          id: z.number().int().positive(),
          speciesId: z.number().int().positive(),
          nature: z.string().max(20),
          abilitySlot: z.number().int().min(0).max(2),
          shiny: z.boolean(),
          hatch: z.number().min(0),
        }),
      )
      .max(3),
    nextEggId: z.number().int().positive(),
  }),
  nextUid: z.number().int().positive(),
  lastTick: z.number(),
  seed: z.number().int().min(0),
}) as unknown as z.ZodType<GameState>;

const pokemonType = z.enum(POKEMON_TYPES);

/** Les 1025 espèces, une ligne chacune ; le catalogue change rarement, on le garde en mémoire. */
let dexCache: Promise<Species[]> | null = null;

function loadDex(db: Context["db"]): Promise<Species[]> {
  dexCache ??= db
    .execute<{
      id: number;
      name: string;
      types: string;
      stats: number[];
      evolves_from: number | null;
      generation: number;
      capture_rate: number;
      legendary: boolean;
      mythical: boolean;
      abilities: (string | null)[] | null;
      egg_groups: string[] | null;
    }>(
      sql`
      with variety as (
        select id, species_id from pokemon where is_default
      ),
      stat_gen as (
        select pokemon_id, max(generation_id) as gid from pokemon_stat group by pokemon_id
      ),
      stats as (
        select s.pokemon_id, array_agg(s.base_stat order by s.stat_id) as stats
        from pokemon_stat s
        join stat_gen g on g.pokemon_id = s.pokemon_id and g.gid = s.generation_id
        where s.stat_id <= 6
        group by s.pokemon_id
      ),
      type_gen as (
        select pokemon_id, max(generation_id) as gid from pokemon_type group by pokemon_id
      ),
      ability_gen as (
        select pokemon_id, max(generation_id) as gid from pokemon_ability group by pokemon_id
      ),
      abilities as (
        select pa.pokemon_id,
          array[
            max(a.identifier) filter (where pa.slot = 1),
            max(a.identifier) filter (where pa.slot = 2),
            max(a.identifier) filter (where pa.slot = 3)
          ] as abilities
        from pokemon_ability pa
        join ability_gen g on g.pokemon_id = pa.pokemon_id and g.gid = pa.generation_id
        join ability a on a.id = pa.ability_id
        group by pa.pokemon_id
      ),
      egg_groups as (
        select peg.species_id, array_agg(eg.identifier order by eg.id) as egg_groups
        from pokemon_egg_group peg
        join egg_group eg on eg.id = peg.egg_group_id
        group by peg.species_id
      ),
      types as (
        select t.pokemon_id, string_agg(tt.identifier, '/' order by t.slot) as types
        from pokemon_type t
        join type_gen g on g.pokemon_id = t.pokemon_id and g.gid = t.generation_id
        join type tt on tt.id = t.type_id
        group by t.pokemon_id
      )
      select sp.id, coalesce(fr.name, sp.identifier) as name, types.types, stats.stats,
        sp.evolves_from_species_id as evolves_from, sp.generation_id as generation,
        sp.capture_rate, (sp.is_legendary or sp.is_mythical) as legendary,
        sp.is_mythical as mythical, abilities.abilities, egg_groups.egg_groups
      from species sp
      join variety on variety.species_id = sp.id
      join stats on stats.pokemon_id = variety.id
      join types on types.pokemon_id = variety.id
      left join abilities on abilities.pokemon_id = variety.id
      left join egg_groups on egg_groups.species_id = sp.id
      left join species_name fr on fr.species_id = sp.id and fr.language = 'fr'
      order by sp.id
    `,
    )
    .then(({ rows }) =>
      rows.map((row) => {
        const [hp = 0, attack = 0, defense = 0, spAttack = 0, spDefense = 0, speed = 0] = row.stats;
        return {
          id: row.id,
          name: row.name,
          types: row.types.split("/").map((type) => pokemonType.parse(type)),
          stats: { hp, attack, defense, spAttack, spDefense, speed },
          evolvesFrom: row.evolves_from,
          generation: row.generation,
          captureRate: row.capture_rate,
          legendary: row.legendary,
          mythical: row.mythical,
          abilities: row.abilities ?? [],
          eggGroups: row.egg_groups ?? [],
        };
      }),
    )
    .catch((error: unknown) => {
      dexCache = null;
      throw error;
    });
  return dexCache;
}

/** Noms français des attaques, indexés par identifiant Showdown (« vinewhip »). */
let moveNamesCache: Promise<Record<string, string>> | null = null;

function loadMoveNames(db: Context["db"]): Promise<Record<string, string>> {
  moveNamesCache ??= db
    .execute<{ identifier: string; name: string }>(
      sql`select m.identifier, n.name from move m
          join move_name n on n.move_id = m.id and n.language = 'fr'`,
    )
    .then(({ rows }) =>
      Object.fromEntries(rows.map((row) => [row.identifier.replace(/[^a-z0-9]/g, ""), row.name])),
    )
    .catch((error: unknown) => {
      moveNamesCache = null;
      throw error;
    });
  return moveNamesCache;
}

/** Noms français des talents, par identifiant PokéAPI (« swift-swim »). */
let abilityNamesCache: Promise<Record<string, string>> | null = null;

function loadAbilityNames(db: Context["db"]): Promise<Record<string, string>> {
  abilityNamesCache ??= db
    .execute<{ identifier: string; name: string }>(
      sql`select a.identifier, n.name from ability a
          join ability_name n on n.ability_id = a.id and n.language = 'fr'`,
    )
    .then(({ rows }) => Object.fromEntries(rows.map((row) => [row.identifier, row.name])))
    .catch((error: unknown) => {
      abilityNamesCache = null;
      throw error;
    });
  return abilityNamesCache;
}

export const foyerRouter = {
  /** Le membre connecté peut-il jouer ? Sert à la page pour afficher un refus clair. */
  access: protectedProcedure.handler(({ context }) => ({
    allowed: canPlayFoyer(context.session.user.email),
  })),

  dex: foyerProcedure.handler(({ context }) => loadDex(context.db)),

  moveNames: foyerProcedure.handler(({ context }) => loadMoveNames(context.db)),

  abilityNames: foyerProcedure.handler(({ context }) => loadAbilityNames(context.db)),

  load: foyerProcedure.handler(async ({ context }) => {
    const [row] = await context.db
      .select({ state: foyerSave.state, updatedAt: foyerSave.updatedAt })
      .from(foyerSave)
      .where(eq(foyerSave.userId, context.session.user.id))
      .limit(1);
    if (!row) return { state: null, updatedAt: null };
    const parsed = gameStateSchema.safeParse(migrateSave(row.state));
    // Une sauvegarde illisible (ancienne version) repart de zéro plutôt que de bloquer la page.
    return { state: parsed.success ? parsed.data : null, updatedAt: row.updatedAt };
  }),

  save: foyerProcedure
    .input(z.object({ state: gameStateSchema }))
    .handler(async ({ context, input }) => {
      const updatedAt = new Date();
      await context.db
        .insert(foyerSave)
        .values({ userId: context.session.user.id, state: input.state, updatedAt })
        .onConflictDoUpdate({
          target: foyerSave.userId,
          set: { state: input.state, updatedAt },
        });
      return { updatedAt };
    }),

  reset: foyerProcedure.handler(async ({ context }) => {
    await context.db.delete(foyerSave).where(eq(foyerSave.userId, context.session.user.id));
    return { ok: true };
  }),
};
