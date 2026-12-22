import { Button } from "@pokedata/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRightIcon, SearchIcon } from "lucide-react";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { PageContainer } from "@/components/page-container";
import { PageHeader, PageTitle } from "@/components/page-header";
import { StatTile } from "@/components/stat-tile";
import { catalogStatsOptions } from "@/features/encyclopedia/queries";
import { PageCards } from "@/features/navigation/page-cards";
import { staticPages, type StaticPage } from "@/features/navigation/pages";
import { openSearchPalette } from "@/features/search/use-search-shortcut";

const SCOPE = { locale: "fr", generationId: 9 } as const;

/** Pages mises en avant, au-delà des listes du catalogue. */
const HIGHLIGHT_PATHS: StaticPage["path"][] = [
  "/pokedex/recherche",
  "/encyclopedie/lieux",
  "/strategie/formats",
  "/outils/comparateur",
  "/outils/vitesse",
  "/outils/couverture",
];
const HIGHLIGHTS = HIGHLIGHT_PATHS.flatMap(
  (path) => staticPages.find((page) => page.path === path) ?? [],
);

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(catalogStatsOptions(SCOPE));
  },
  head: () => ({
    meta: [
      { title: "Pokedata · Explorez l’univers Pokémon" },
      {
        name: "description",
        content:
          "Pokédex, talents, attaques, objets, baies et table des types, génération par génération.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  const { data: stats } = useSuspenseQuery(catalogStatsOptions(SCOPE));

  return (
    <PageContainer className="gap-10">
      <div className="flex max-w-3xl flex-col items-start gap-6">
        <PageHeader>
          <PageTitle>Le catalogue Pokémon, mesuré et numéroté.</PageTitle>
          <p className="max-w-xl text-muted-foreground">
            Fiches, statistiques, talents, attaques et relations de types, consultables pour chaque
            génération. Du premier Pokémon à votre prochaine équipe.
          </p>
        </PageHeader>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" nativeButton={false} render={<Link to="/pokedex" />}>
            Ouvrir le Pokédex
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
          <Button size="lg" variant="outline" onClick={openSearchPalette}>
            <SearchIcon data-icon="inline-start" />
            Rechercher
          </Button>
        </div>
      </div>

      <section aria-labelledby="catalogue-title" className="flex flex-col gap-4">
        <h2 id="catalogue-title" className="label-mono text-muted-foreground">
          Le catalogue
        </h2>
        <CardGrid>
          <CardGridItem>
            <StatTile
              value={stats.pokemon}
              label="variétés de Pokémon"
              link={<Link to="/pokedex" />}
            />
          </CardGridItem>
          <CardGridItem>
            <StatTile
              value={stats.moves}
              label="attaques"
              link={<Link to="/encyclopedie/attaques" />}
            />
          </CardGridItem>
          <CardGridItem>
            <StatTile
              value={stats.abilities}
              label="talents"
              link={<Link to="/encyclopedie/talents" />}
            />
          </CardGridItem>
          <CardGridItem>
            <StatTile
              value={stats.items}
              label="objets"
              link={<Link to="/encyclopedie/objets" />}
            />
          </CardGridItem>
          <CardGridItem>
            <StatTile
              value={stats.berries}
              label="baies"
              link={<Link to="/encyclopedie/objets" search={{ q: "baie" }} />}
            />
          </CardGridItem>
          <CardGridItem>
            <StatTile value={stats.types} label="types" link={<Link to="/encyclopedie/types" />} />
          </CardGridItem>
        </CardGrid>
      </section>

      <section aria-labelledby="chercher-title" className="flex flex-col gap-4">
        <h2 id="chercher-title" className="label-mono text-muted-foreground">
          Chercher et comparer
        </h2>
        <PageCards pages={HIGHLIGHTS} />
      </section>
    </PageContainer>
  );
}
