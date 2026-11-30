import {
  eggGroup,
  eggGroupName,
  pokemon,
  pokemonEggGroup,
  pokemonType,
  species,
  speciesName,
} from "@pokedata/db/schema/catalog";
import { and, asc, eq } from "drizzle-orm";

import { detailInput, pokemonEntryColumns, withFormSuffix } from "../catalog-input";
import { publicProcedure } from "../index";

/** Un groupe d'œufs et ses espèces (variété par défaut), présentes à la génération consultée. */
const detail = publicProcedure.input(detailInput).handler(async ({ context, input }) => {
  const [entry] = await context.db
    .select({ id: eggGroup.id, identifier: eggGroup.identifier, name: eggGroupName.name })
    .from(eggGroup)
    .innerJoin(
      eggGroupName,
      and(eq(eggGroupName.eggGroupId, eggGroup.id), eq(eggGroupName.language, input.locale)),
    )
    .where(eq(eggGroup.identifier, input.identifier))
    .limit(1);

  if (!entry) return null;

  const members = await context.db
    .select(pokemonEntryColumns)
    .from(pokemonEggGroup)
    .innerJoin(species, eq(species.id, pokemonEggGroup.speciesId))
    .innerJoin(pokemon, and(eq(pokemon.speciesId, species.id), eq(pokemon.isDefault, true)))
    .innerJoin(
      speciesName,
      and(eq(speciesName.speciesId, species.id), eq(speciesName.language, input.locale)),
    )
    .innerJoin(
      pokemonType,
      // Comme pour les talents : une espèce absente à cette génération n'a pas de typage.
      and(
        eq(pokemonType.pokemonId, pokemon.id),
        eq(pokemonType.generationId, input.generationId),
        eq(pokemonType.slot, 1),
      ),
    )
    .where(eq(pokemonEggGroup.eggGroupId, entry.id))
    .orderBy(asc(species.id));

  return { ...entry, pokemon: withFormSuffix(members) };
});

export const eggGroupsRouter = { detail };
