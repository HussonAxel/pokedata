import { createFileRoute } from "@tanstack/react-router";

import { ListHeader } from "@/components/list-header";
import { talentListOptions } from "@/features/encyclopedia/queries";
import { encyclopediaSearchSchema } from "@/features/encyclopedia/search";

export const Route = createFileRoute("/encyclopedie/talents/")({
  validateSearch: encyclopediaSearchSchema,
  staticData: { itemsColumn: "talents" },
  loaderDeps: ({ search }) => ({ gen: search.gen }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(
      talentListOptions({ locale: "fr", generationId: deps.gen }),
    );
  },
  head: () => ({ meta: [{ title: "Talents · Pokedata" }] }),
  component: Page,
});

function Page() {
  return (
    <ListHeader title="Talents" type="psychic">
      L’effet de chaque talent, et les Pokémon qui peuvent l’avoir.
    </ListHeader>
  );
}
