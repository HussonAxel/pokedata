import { Alert, AlertDescription } from "@pokedata/ui/components/alert";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { ConstructionIcon } from "lucide-react";

import { PageContainer } from "@/components/page-container";
import { PageEyebrow, PageHeader, PageTitle } from "@/components/page-header";
import { MECHANICS } from "@/features/encyclopedia/mechanics";
import { listSearchSchema } from "@/features/pokedex/search";

export const Route = createFileRoute("/encyclopedie/mecaniques/$slug/")({
  validateSearch: listSearchSchema,
  staticData: { itemsColumn: "mecaniques", detail: true },
  loader: ({ params }) => {
    const mechanic = MECHANICS.find((entry) => entry.slug === params.slug);
    if (!mechanic) throw notFound();
    return mechanic;
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData ? `${loaderData.title} · Mécaniques · Pokedata` : "Mécanique · Pokedata",
      },
    ],
  }),
  component: Page,
});

function Page() {
  const mechanic = Route.useLoaderData();

  return (
    <PageContainer className="max-w-4xl">
      <PageHeader>
        <PageEyebrow>mécanique</PageEyebrow>
        <PageTitle>{mechanic.title}</PageTitle>
        <p className="text-muted-foreground">{mechanic.summary}</p>
      </PageHeader>
      <Alert>
        <ConstructionIcon />
        <AlertDescription>
          Page prévue : l’explication détaillée de cette mécanique sera ajoutée progressivement.
        </AlertDescription>
      </Alert>
    </PageContainer>
  );
}
