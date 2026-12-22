import { createFileRoute } from "@tanstack/react-router";

import { ListPlaceholder } from "@/components/list-placeholder";
import { locationListOptions } from "@/features/encyclopedia/queries";
import { locationSearchSchema } from "@/features/encyclopedia/search";

export const Route = createFileRoute("/encyclopedie/lieux/")({
  validateSearch: locationSearchSchema,
  staticData: { itemsColumn: "lieux" },
  loaderDeps: ({ search }) => ({ gen: search.gen }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(
      locationListOptions({ locale: "fr", generationId: deps.gen }),
    );
  },
  head: () => ({ meta: [{ title: "Lieux · Pokedata" }] }),
  component: Page,
});

function Page() {
  return (
    <ListPlaceholder title="Lieux">
      Choisissez un lieu dans la liste pour voir ses Pokémon sauvages. La source ne couvre pas la
      génération 9, Légendes : Arceus, ni Diamant Étincelant et Perle Scintillante.
    </ListPlaceholder>
  );
}
