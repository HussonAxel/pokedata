import { createFileRoute } from "@tanstack/react-router";

import { ListHeader } from "@/components/list-header";
import { listSearchSchema } from "@/features/pokedex/search";

export const Route = createFileRoute("/encyclopedie/mecaniques/")({
  validateSearch: listSearchSchema,
  staticData: { itemsColumn: "mecaniques" },
  head: () => ({ meta: [{ title: "Mécaniques · Pokedata" }] }),
  component: Page,
});

function Page() {
  return (
    <ListHeader title="Mécaniques" type="steel">
      Les règles du jeu expliquées : statistiques, dégâts, capture, reproduction.
    </ListHeader>
  );
}
