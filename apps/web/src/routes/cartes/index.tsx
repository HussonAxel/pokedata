import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "@/features/navigation/planned-page";

export const Route = createFileRoute("/cartes/")({
  head: () => ({ meta: [{ title: "JCC · Pokedata" }] }),
  component: Page,
});

function Page() {
  return <PlannedPage path="/cartes" />;
}
