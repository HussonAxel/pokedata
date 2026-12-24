import { Button } from "@pokedata/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@pokedata/ui/components/empty";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { HeartIcon } from "lucide-react";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { PageContainer } from "@/components/page-container";
import { PageHeader, PageTitle, PageTitleNote } from "@/components/page-header";
import { favoritesOptions } from "@/features/member/queries";
import { PokemonLinkCard } from "@/features/pokedex/pokemon-link-card";
import { LATEST_GENERATION } from "@/features/pokedex/search";

export const Route = createFileRoute("/_auth/moi/favoris/")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(favoritesOptions());
  },
  head: () => ({ meta: [{ title: "Mes favoris · Pokedata" }] }),
  component: Page,
});

function Page() {
  const { data } = useSuspenseQuery(favoritesOptions());

  if (!data.length) {
    return (
      <PageContainer>
        <PageHeader>
          <PageTitle>Mes favoris</PageTitle>
        </PageHeader>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HeartIcon />
            </EmptyMedia>
            <EmptyTitle>Aucun favori pour l’instant</EmptyTitle>
            <EmptyDescription>
              Le cœur, en haut de la fiche d’un Pokémon, l’ajoute ici.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button nativeButton={false} render={<Link to="/pokedex" />}>
              Ouvrir le Pokédex
            </Button>
          </EmptyContent>
        </Empty>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader>
          <PageTitle>
            Mes favoris <PageTitleNote>{data.length}</PageTitleNote>
          </PageTitle>
        </PageHeader>
        <Button variant="outline" size="sm" nativeButton={false} render={<Link to="/pokedex" />}>
          Ouvrir le Pokédex
        </Button>
      </div>
      <CardGrid>
        {data.map((entry) => (
          <CardGridItem key={entry.id}>
            <PokemonLinkCard
              pokemonId={entry.id}
              identifier={entry.identifier}
              dexNumber={entry.dexNumber}
              name={entry.name}
              gen={LATEST_GENERATION}
            />
          </CardGridItem>
        ))}
      </CardGrid>
    </PageContainer>
  );
}
