import { createFileRoute } from "@tanstack/react-router";

import { SectionPage } from "@/features/navigation/page-cards";

export const Route = createFileRoute("/strategie/")({
  head: () => ({ meta: [{ title: "Stratégie · Pokedata" }] }),
  component: () => <SectionPage path="/strategie" />,
});
