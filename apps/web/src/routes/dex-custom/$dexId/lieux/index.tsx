import { createFileRoute, notFound } from "@tanstack/react-router";

import { ListPlaceholder } from "@/components/list-placeholder";
import { customDexLocationsOptions } from "@/features/custom-dex/queries";
import { customDexSearchSchema } from "@/features/custom-dex/search";

export const Route = createFileRoute("/dex-custom/$dexId/lieux/")({
  validateSearch: customDexSearchSchema,
  staticData: { itemsColumn: "dexCustomLieux" },
  loader: async ({ context, params }) => {
    const dex = await context.queryClient.ensureQueryData(customDexLocationsOptions(params.dexId));
    if (!dex) throw notFound();
    return { title: dex.title };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `Lieux · ${loaderData.title} · Pokedata` : "Lieux de capture" }],
  }),
  component: Page,
});

function Page() {
  const { title } = Route.useLoaderData();

  return (
    <ListPlaceholder title={`Lieux de capture · ${title}`}>
      Choisissez un lieu dans la liste pour voir ses Pokémon sauvages, leurs niveaux et leurs taux
      de rencontre.
    </ListPlaceholder>
  );
}
