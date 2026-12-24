import { createFileRoute } from "@tanstack/react-router";

import { ListHeader } from "@/components/list-header";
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
    <ListHeader title="Pokédex régionaux" type="dragon">
      Le Pokédex de chaque région, dans la numérotation de ses jeux.
    </ListHeader>
  );
}
