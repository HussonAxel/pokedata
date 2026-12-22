import { Alert, AlertDescription } from "@pokedata/ui/components/alert";
import { Button } from "@pokedata/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, ConstructionIcon } from "lucide-react";

import { PageContainer } from "@/components/page-container";
import { PageHeader, PageTitle } from "@/components/page-header";
import { plannedPages, type PageDefinition } from "@/features/navigation/pages";

type PlannedPageDefinition = Pick<PageDefinition, "path" | "title"> & { description?: string };

/** Page prévue, pas encore construite. Aucun menu n'y mène, seulement le plan du site. */
export function PlannedPage({ path }: { path: (typeof plannedPages)[number]["path"] }) {
  const page: PlannedPageDefinition = plannedPages.find((entry) => entry.path === path)!;

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>{page.title}</PageTitle>
        {page.description ? <p className="text-muted-foreground">{page.description}</p> : null}
      </PageHeader>
      <Alert className="max-w-2xl">
        <ConstructionIcon />
        <AlertDescription>Cette page est prévue, elle n’a pas encore de contenu.</AlertDescription>
      </Alert>
      <Button
        variant="outline"
        size="sm"
        nativeButton={false}
        className="self-start"
        render={<Link to="/plan-du-site" />}
      >
        Voir les pages en ligne
        <ArrowRightIcon data-icon="inline-end" />
      </Button>
    </PageContainer>
  );
}
