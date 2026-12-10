import { createFileRoute } from "@tanstack/react-router";

import { ListPlaceholder } from "@/components/list-placeholder";
import { listSearchSchema } from "@/features/pokedex/search";

export const Route = createFileRoute("/encyclopedie/mecaniques/")({
  validateSearch: listSearchSchema,
  staticData: { itemsColumn: "mecaniques" },
  head: () => ({ meta: [{ title: "Mécaniques · Pokedata" }] }),
  component: Page,
});

function Page() {
  return (
    <ListPlaceholder title="Mécaniques">
      Les règles du jeu expliquées : statistiques, dégâts, capture, reproduction… Choisissez une
      mécanique dans la liste.
    </ListPlaceholder>
  );
}
