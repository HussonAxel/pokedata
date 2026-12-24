import { createFileRoute } from "@tanstack/react-router";

import { ListHeader } from "@/components/list-header";
import { pokedexIndexOptions, pokedexReferenceOptions } from "@/features/pokedex/queries";
import { pokedexSearchSchema } from "@/features/pokedex/search";

export const Route = createFileRoute("/pokedex/")({
  validateSearch: pokedexSearchSchema,
  staticData: { itemsColumn: "pokemon" },
  // Seule la génération déclenche un rechargement : la recherche et le filtre
  // par type sont appliqués dans le navigateur sur l'index déjà chargé.
  loaderDeps: ({ search }) => ({ gen: search.gen }),
  loader: async ({ context, deps }) => {
    const scope = { locale: "fr" as const, generationId: deps.gen };

    await Promise.all([
      context.queryClient.ensureQueryData(pokedexIndexOptions(scope)),
      context.queryClient.ensureQueryData(pokedexReferenceOptions(scope)),
    ]);
  },
  head: () => ({ meta: [{ title: "Pokédex national · Pokedata" }] }),
  component: Page,
});

/** En-tête de la page ; la liste elle-même est posée par la coquille (`PokemonColumn`). */
function Page() {
  return (
    <ListHeader title="Pokédex national" type="grass">
      Toutes les espèces et leurs formes régionales. Filtrez par type ou par génération, puis ouvrez
      une fiche.
    </ListHeader>
  );
}
