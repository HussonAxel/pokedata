import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "@/features/navigation/planned-page";

export const Route = createFileRoute("/cartes-pocket/")({
  head: () => ({ meta: [{ title: "JCC Pocket · Pokedata" }] }),
  component: Page,
});

function Page() {
  return <PlannedPage path="/cartes-pocket" />;
}
