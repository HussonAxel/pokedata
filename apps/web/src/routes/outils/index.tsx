import { createFileRoute } from "@tanstack/react-router";

import { SectionPage } from "@/features/navigation/page-cards";

export const Route = createFileRoute("/outils/")({
  head: () => ({ meta: [{ title: "Outils · Pokedata" }] }),
  component: () => <SectionPage path="/outils" />,
});
