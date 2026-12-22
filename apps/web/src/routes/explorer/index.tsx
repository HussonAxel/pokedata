import { createFileRoute } from "@tanstack/react-router";

import { SectionPage } from "@/features/navigation/page-cards";

export const Route = createFileRoute("/explorer/")({
  head: () => ({ meta: [{ title: "Explorer · Pokedata" }] }),
  component: () => <SectionPage path="/explorer" />,
});
