import { createFileRoute } from "@tanstack/react-router";

import { ListPlaceholder } from "@/components/list-placeholder";
import { regionalDexListOptions } from "@/features/pokedex/queries";
import { listSearchSchema } from "@/features/pokedex/search";

export const Route = createFileRoute("/pokedex/regionaux/")({
  validateSearch: listSearchSchema,
  staticData: { itemsColumn: "regionaux" },
  loader: ({ context }) => context.queryClient.ensureQueryData(regionalDexListOptions()),
  head: () => ({ meta: [{ title: "Pokédex régionaux · Pokedata" }] }),
  component: Page,
});

function Page() {
  return (
    <ListPlaceholder title="Pokédex régionaux">
      Choisissez un Pokédex dans la liste pour afficher ses Pokémon dans l’ordre de la région.
    </ListPlaceholder>
  );
}
