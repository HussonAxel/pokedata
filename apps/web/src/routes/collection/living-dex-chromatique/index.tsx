import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "@/features/navigation/planned-page";

export const Route = createFileRoute("/collection/living-dex-chromatique/")({
  head: () => ({ meta: [{ title: "Shiny Living Dex · Pokedata" }] }),
  component: Page,
});

function Page() {
  return <PlannedPage path="/collection/living-dex-chromatique" />;
}
