import { createFileRoute } from "@tanstack/react-router";

import { ListHeader } from "@/components/list-header";
import { itemListOptions } from "@/features/encyclopedia/queries";
import { encyclopediaSearchSchema } from "@/features/encyclopedia/search";

export const Route = createFileRoute("/encyclopedie/objets/")({
  validateSearch: encyclopediaSearchSchema,
  staticData: { itemsColumn: "objets" },
  loaderDeps: ({ search }) => ({ gen: search.gen }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(
      itemListOptions({ locale: "fr", generationId: deps.gen }),
    );
  },
  head: () => ({ meta: [{ title: "Objets · Pokedata" }] }),
  component: Page,
});

function Page() {
  return (
    <ListHeader title="Objets" type="electric">
      Objets, baies et machines, avec leur effet et leur catégorie.
    </ListHeader>
  );
}
