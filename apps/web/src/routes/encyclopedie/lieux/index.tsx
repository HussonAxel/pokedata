import { createFileRoute } from "@tanstack/react-router";

import { ListHeader } from "@/components/list-header";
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
    <ListHeader title="Lieux" type="ground">
      Les Pokémon sauvages de chaque lieu, avec leurs niveaux et leurs taux, jeu par jeu.
    </ListHeader>
  );
}
