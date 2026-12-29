import {
  BUILDING_IDS,
  CROP_IDS,
  CISTERN_CAPACITY,
  FOYER_RANKS,
  PACE_IDS,
  POKEMON_TYPES,
  RESOURCE_IDS,
  SAVE_VERSION,
  STRUCTURE_IDS,
  STRUCTURES,
  isStructure,
  homeBeds,
  WORLD_H,
  WORLD_W,
  type GameState,
} from "@pokedata/game";
import { z } from "zod";

/** Identifiant d'un bâtiment placé : le type (« orchard ») ou un exemplaire (« orchard-2 »). */
const buildingId = z
  .string()
  .regex(/^[a-z]+(-\d+)?$/)
  .max(24);
const buildingKind = z.enum([...BUILDING_IDS, "center", "daycare", ...STRUCTURE_IDS]);
const share = z.number().min(0).max(1);
const percent = z.number().min(0).max(100);
const pokemonTypeSchema = z.enum(POKEMON_TYPES);
const count = z.number().finite().min(0);
const nodeKind = z.enum(["wild", "elite", "gather", "camp", "treasure", "event", "boss"]);

/** Forme d'une sauvegarde : refuse tout ce que le jeu ne saurait pas relire. */
export const gameStateSchema = z
  .object({
    version: z.literal(SAVE_VERSION),
    resources: z.object(Object.fromEntries(RESOURCE_IDS.map((id) => [id, count])) as never),
    mons: z
      .array(
        z.object({
          uid: z.number().int().positive(),
          speciesId: z.number().int().positive(),
          job: buildingId.nullable(),
          home: buildingId.nullable(),
          level: z.number().int().min(1).max(100),
          xp: z.number().int().min(0),
          stamina: z.number().min(0).max(1),
          resting: z.boolean(),
          nature: z.string().max(20),
          abilitySlot: z.number().int().min(0).max(2),
          shiny: z.boolean(),
          mood: percent,
          bond: percent,
          petAt: z.number().min(0),
          boxed: z.boolean(),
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
        .max(600),
      paths: z.array(
        z
          .number()
          .int()
          .min(0)
          .max(WORLD_W * WORLD_H - 1),
      ),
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
    rank: z.number().int().min(1).max(FOYER_RANKS.length),
    pace: z.enum(PACE_IDS),
    orders: z.record(
      buildingId,
      z.object({
        paused: z.boolean(),
        priority: z.number().int().min(0).max(2),
        reserve: count,
      }),
    ),
    protectWater: z.boolean(),
    gardens: z.record(
      buildingId,
      z.object({
        crop: z.enum(CROP_IDS).nullable(),
        alternate: z.enum(CROP_IDS).nullable(),
        rotated: z.boolean(),
        growth: share,
        irrigation: z.enum(["rain", "safe", "open"]),
      }),
    ),
    cisterns: z.record(buildingId, count.max(CISTERN_CAPACITY * 3)),
    supply: z.object({ meals: share, berries: share, water: share }),
    nextUid: z.number().int().positive(),
    lastTick: z.number(),
    seed: z.number().int().min(0),
  })
  .refine((save) => {
    const beds = new Map<string, number>();
    for (const { id, kind } of save.domain.placed) {
      if (isStructure(kind) && STRUCTURES[kind].category === "home")
        beds.set(id, homeBeds(save.buildings[id] ?? 1));
    }
    for (const mon of save.mons) {
      if (mon.home === null) continue;
      const free = beds.get(mon.home) ?? 0;
      if (free <= 0 || mon.boxed || save.daycare.parents.includes(mon.uid)) return false;
      beds.set(mon.home, free - 1);
    }
    return true;
  }, "Réservation de lit incohérente")
  .refine((save) => {
    const fields = save.domain.placed.filter((place) => place.kind === "garden");
    const tanks = save.domain.placed.filter((place) => place.kind === "cistern");
    return (
      fields.length === Object.keys(save.gardens).length &&
      fields.every(({ id }) => {
        const bed = save.gardens[id];
        return (
          !!bed &&
          (bed.crop === null
            ? bed.growth === 0 && !bed.rotated && !bed.alternate
            : bed.crop !== bed.alternate)
        );
      }) &&
      tanks.length === Object.keys(save.cisterns).length &&
      tanks.every(
        ({ id }) =>
          save.cisterns[id] !== undefined &&
          save.cisterns[id] <= CISTERN_CAPACITY * (save.buildings[id] ?? 1),
      )
    );
  }, "Potager ou citerne incohérent") as unknown as z.ZodType<GameState>;
