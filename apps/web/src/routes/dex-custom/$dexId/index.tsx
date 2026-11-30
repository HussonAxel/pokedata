import { Button } from "@pokedata/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { MapPinIcon } from "lucide-react";

import { ListPlaceholder } from "@/components/list-placeholder";
import { customDexIndexOptions } from "@/features/custom-dex/queries";
import { customDexSearchSchema } from "@/features/custom-dex/search";

export const Route = createFileRoute("/dex-custom/$dexId/")({
  validateSearch: customDexSearchSchema,
  staticData: { itemsColumn: "dexCustom" },
  loader: async ({ context, params }) => {
    const dex = await context.queryClient.ensureQueryData(customDexIndexOptions(params.dexId));
    if (!dex) throw notFound();
    return { title: dex.title };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.title} · Dex custom · Pokedata` : "Dex custom" }],
  }),
  component: Page,
});

function Page() {
  const { dexId } = Route.useParams();
  const { data } = useSuspenseQuery(customDexIndexOptions(dexId));
  if (!data) return null;

  return (
    <ListPlaceholder title={data.title}>
      <span className="flex flex-col items-center gap-4">
        <span>
          {data.counts.species} espèces, {data.counts.forms} formes
          {data.counts.powerForms ? ` et ${data.counts.powerForms} formes de puissance` : ""}.
          Choisissez un Pokémon dans la liste pour afficher sa fiche.
        </span>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to="/dex-custom/$dexId/lieux" params={{ dexId }} />}
        >
          <MapPinIcon data-icon="inline-start" />
          Lieux de capture ({data.counts.locations})
        </Button>
      </span>
    </ListPlaceholder>
  );
}
