import type { InferRouterOutputs, RouterClient } from "@orpc/server";

import { protectedProcedure, publicProcedure } from "../index";

import { pokedexRouter } from "./pokedex";
import { catalogRouter } from "./catalog";
import { customDexRouter } from "./custom-dex";
import { eggGroupsRouter } from "./egg-groups";
import { foyerRouter } from "./foyer";
import { berriesRouter, itemsRouter } from "./items";
import { locationsRouter } from "./locations";
import { memberRouter } from "./member";
import { movesRouter } from "./moves";
import { regionalDexRouter } from "./regional-dex";
import { talentsRouter } from "./talents";
import { strategyRouter } from "./strategy";
import { typesRouter } from "./types";

export const appRouter = {
  healthCheck: publicProcedure.handler(() => {
    return "OK";
  }),
  privateData: protectedProcedure.handler(({ context }) => {
    return {
      message: "This is private",
      user: context.session?.user,
    };
  }),
  catalog: catalogRouter,
  member: memberRouter,
  pokedex: pokedexRouter,
  regionalDex: regionalDexRouter,
  talents: talentsRouter,
  moves: movesRouter,
  items: itemsRouter,
  berries: berriesRouter,
  types: typesRouter,
  eggGroups: eggGroupsRouter,
  locations: locationsRouter,
  foyer: foyerRouter,
  strategy: strategyRouter,
  customDex: customDexRouter,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
export type AppRouterOutputs = InferRouterOutputs<typeof appRouter>;
