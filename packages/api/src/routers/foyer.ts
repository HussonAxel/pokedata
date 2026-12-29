import { foyerSave } from "@pokedata/db/schema/foyer";
import { env } from "@pokedata/env/server";
import { POKEMON_TYPES, migrateSave, type Species } from "@pokedata/game";
import { ORPCError } from "@orpc/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import type { Context } from "../context";
import { gameStateSchema } from "../foyer/save-schema";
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
    // Repartir de zéro écraserait la partie à la première sauvegarde : mieux vaut s'arrêter.
    if (!parsed.success) {
      console.error("Sauvegarde du Foyer illisible", parsed.error.issues.slice(0, 5));
      throw new ORPCError("UNPROCESSABLE_CONTENT", {
        message: "Ta partie n'a pas pu être relue. Elle est conservée telle quelle.",
      });
    }
    return { state: parsed.data, updatedAt: row.updatedAt };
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
