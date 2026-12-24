import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { PageContainer } from "@/components/page-container";
import { PageHeader, PageMeta, PageTitle } from "@/components/page-header";
import { StatTile } from "@/components/stat-tile";
import { catalogFeaturedOptions, catalogStatsOptions } from "@/features/encyclopedia/queries";
import { FeaturedPokemonCard } from "@/features/home/featured-pokemon";
import { GameAccessSection } from "@/features/home/game-access";
import { HomeSearch } from "@/features/home/home-search";
import { PageCards } from "@/features/navigation/page-cards";
import { staticPages, type StaticPage } from "@/features/navigation/pages";
import { defaultGeneration, usePlayedGame } from "@/features/played-game/played-game";
import { VERSION_GROUPS } from "@/features/pokedex/game-version";
import { LATEST_GENERATION } from "@/features/pokedex/generation";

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
    const scope = { locale: "fr" as const, generationId: defaultGeneration() };
    await Promise.all([
      context.queryClient.ensureQueryData(catalogStatsOptions(scope)),
      context.queryClient.ensureQueryData(catalogFeaturedOptions(scope)),
    ]);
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
  const played = usePlayedGame();
  const generationId = played?.generation ?? LATEST_GENERATION;
  const activeGame = played ? VERSION_GROUPS[played.id] : undefined;
  const { data: stats } = useSuspenseQuery(catalogStatsOptions({ locale: "fr", generationId }));

  return (
    <PageContainer className="gap-10">
      <div className="grid items-center gap-6 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] @3xl:gap-8">
        <div className="flex min-w-0 flex-col items-start gap-6">
          <PageHeader>
            <PageMeta>
              {activeGame
                ? `Ma partie · ${activeGame.name}`
                : `Catalogue Pokémon ( G${generationId} )`}
            </PageMeta>
            <PageTitle>Le catalogue Pokémon, mesuré et numéroté.</PageTitle>
            <p className="max-w-xl text-muted-foreground">
              Fiches, statistiques, talents, attaques et lieux de capture, consultables pour chaque
              génération. Du premier Pokémon à votre prochaine équipe.
            </p>
          </PageHeader>
          <HomeSearch />
        </div>

        <FeaturedPokemonCard generationId={generationId} />
      </div>

      <GameAccessSection />

      <section aria-labelledby="catalogue-title" className="flex flex-col gap-4">
        <h2 id="catalogue-title" className="label-mono text-muted-foreground">
          {played ? `Le catalogue · Génération ${generationId}` : "Le catalogue"}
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
