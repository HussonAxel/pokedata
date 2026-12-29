import {
  RESOURCE_IDS,
  CISTERN_CAPACITY,
  assign,
  buildNew,
  catchUp,
  createDex,
  editPaths,
  migrateSave,
  newGame,
  placedById,
  reserveBed,
  setOrder,
  sow,
  transferWater,
  type GameState,
} from "@pokedata/game";
import { describe, expect, it } from "vite-plus/test";

import { gameStateSchema } from "./save-schema";

/*
 * Une sauvegarde refusée par ce schéma est une partie perdue : tout ce que le jeu sait
 * produire, ou migrer, doit passer.
 */

const NOW = 1_800_000_000_000;

function valid(state: unknown) {
  const parsed = gameStateSchema.safeParse(state);
  expect(parsed.error?.issues ?? []).toEqual([]);
  return parsed.data!;
}

function applied(result: { ok: true; state: GameState } | { ok: false; error: string }) {
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

describe("schéma des sauvegardes du Foyer", () => {
  it("accepte une partie neuve, puis la même après huit heures", () => {
    const state = valid(newGame(NOW, 5));
    valid(catchUp(state, createDex([]), NOW + 8 * 3600_000).state);
  });

  it("accepte abris, chemins et consignes", () => {
    let state: GameState = newGame(NOW, 5);
    for (const id of RESOURCE_IDS) state.resources[id] = 500;
    const { x, y } = placedById(state, "orchard")!;
    for (const result of [buildNew(state, "leafhome", x - 5, y)]) {
      if (result.ok) state = result.state;
    }
    const paved = editPaths(state, [{ x: x - 1, y: y + 7 }], "draw");
    if (paved.ok) state = paved.state;
    const ordered = setOrder(state, "forge", { paused: true, priority: 2, reserve: 50 });
    if (ordered.ok) state = ordered.state;
    expect(state.domain.paths).toHaveLength(1);
    expect(state.orders.forge?.reserve).toBe(50);
    expect(valid(state)).toEqual(state);
  });

  it("accepte une partie de la version 8, une fois migrée", () => {
    const { rank: _r, pace: _p, orders: _o, supply: _s, ...rest } = newGame(NOW, 5);
    const { meals: _m, ...resources } = rest.resources;
    const { paths: _pa, ...domain } = rest.domain;
    const mons = rest.mons.map(({ mood: _mo, bond: _b, petAt: _pe, boxed: _bo, ...mon }) => mon);
    valid(migrateSave({ ...rest, version: 8, resources, domain, mons }));
  });

  it("migre la version 9 sans changer le terrain ni les affectations", () => {
    const state = newGame(NOW, 5);
    const { gardens: _g, cisterns: _c, protectWater: _w, ...rest } = state;
    const mons = rest.mons.map(({ home: _h, ...mon }) => mon);
    const old = { ...rest, version: 9, mons };
    expect(valid(migrateSave(old))).toEqual(state);
    expect(old.mons[0]).not.toHaveProperty("home");
  });

  it("conserve l’arrosage, le semis suivant, le jardinier et le lit après une absence", () => {
    let state = newGame(NOW, 5);
    state.rank = 4;
    for (const id of RESOURCE_IDS) state.resources[id] = 500;
    state = applied(buildNew(state, "leafhome", 26, 0));
    state = applied(reserveBed(state, 1, "leafhome"));
    state = applied(buildNew(state, "garden", 13, 0));
    state = applied(sow(state, "garden", "berry"));
    state = applied(sow(state, "garden", "star"));
    state = applied(assign(state, 1, "garden"));
    state = applied(buildNew(state, "cistern", 17, 0));
    state = applied(transferWater(state, "cistern", "fill"));
    const later = catchUp(state, createDex([]), NOW + 8 * 3600_000).state;
    expect(valid(JSON.parse(JSON.stringify(later)))).toEqual(later);
    const reject = (change: Partial<GameState>) =>
      expect(gameStateSchema.safeParse({ ...state, ...change }).success).toBe(false);
    reject({ gardens: {} });
    reject({ gardens: { garden: { ...state.gardens.garden!, growth: 1.1 } } });
    reject({ gardens: { garden: { ...state.gardens.garden!, alternate: "berry" } } });
    reject({ cisterns: { cistern: CISTERN_CAPACITY + 1 } });
    reject({ cisterns: { cistern: -1 } });
    reject({ mons: state.mons.map((mon) => ({ ...mon, home: "garden" })) });
    reject({ mons: state.mons.map((mon) => ({ ...mon, home: "leafhome" })) });
  });
});
