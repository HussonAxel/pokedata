import { z } from "zod";

import { listCustomDexes, loadCustomDex } from "../custom-dex/store";
import { publicProcedure } from "../index";

/** Mal formés, un jeu ou une fiche sont introuvables, comme un `identifier` du catalogue. */
const slug = z
  .string()
  .min(1)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .catch("");
const dexInput = z.object({ slug });
const entryInput = dexInput.extend({ identifier: z.string().max(120).catch("") });

/** Pokédex de jeux modifiés importés, avec leurs effectifs. */
const list = publicProcedure.handler(async ({ context }) => {
  const rows = await listCustomDexes(context.db);
  const models = await Promise.all(rows.map((row) => loadCustomDex(context.db, row.slug)));
  return rows.flatMap((row, index) => {
    const model = models[index];
    return model
      ? [{ slug: row.slug, title: row.title, importedAt: row.importedAt, counts: model.counts }]
      : [];
  });
});

/** Liste des espèces et formes d'un Pokédex, pour la colonne de navigation. */
const index = publicProcedure.input(dexInput).handler(async ({ context, input }) => {
  const model = await loadCustomDex(context.db, input.slug);
  return model
    ? { slug: model.slug, title: model.title, counts: model.counts, entries: model.index }
    : null;
});

/** Fiche complète d'un Pokémon : statistiques, attaques, évolutions et lieux. */
const pokemon = publicProcedure.input(entryInput).handler(async ({ context, input }) => {
  const model = await loadCustomDex(context.db, input.slug);
  const detail = model?.detail(input.identifier);
  return model && detail ? { dex: { slug: model.slug, title: model.title }, ...detail } : null;
});

/** Lieux ayant une table d'apparition. */
const locations = publicProcedure.input(dexInput).handler(async ({ context, input }) => {
  const model = await loadCustomDex(context.db, input.slug);
  return model ? { slug: model.slug, title: model.title, entries: model.locations } : null;
});

/** Pokémon d'un lieu, par zone, saison et mode de rencontre. */
const location = publicProcedure.input(entryInput).handler(async ({ context, input }) => {
  const model = await loadCustomDex(context.db, input.slug);
  const entry = model?.location(input.identifier);
  return model && entry ? { dex: { slug: model.slug, title: model.title }, ...entry } : null;
});

export const customDexRouter = { list, index, pokemon, locations, location };
