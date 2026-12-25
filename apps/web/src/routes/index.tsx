import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import { SubSections } from "@/components/section";
import { catalogFeaturedOptions, catalogStatsOptions } from "@/features/encyclopedia/queries";
import { CatalogueTiles } from "@/features/home/catalogue-tiles";
import { CurrentMeta } from "@/features/home/current-meta";
import { HomeHero } from "@/features/home/home-hero";
import { MyGame } from "@/features/home/my-game";
import { defaultGeneration, usePlayedGame } from "@/features/played-game/played-game";
import { LATEST_GENERATION } from "@/features/pokedex/generation";
import { featuredFormats } from "@/features/strategy/format";
import { formatsOptions, formatUsageOptions } from "@/features/strategy/queries";

export const Route = createFileRoute("/")({
  loader: async ({ context: { queryClient } }) => {
    const scope = { locale: "fr" as const, generationId: defaultGeneration() };
    await Promise.all([
      queryClient.ensureQueryData(catalogStatsOptions(scope)),
      queryClient.ensureQueryData(catalogFeaturedOptions(scope)),
      queryClient.ensureQueryData(formatsOptions()).then((formats) => {
        const format = featuredFormats(formats)[0];
        return format && queryClient.ensureQueryData(formatUsageOptions(format.id));
      }),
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
  const generationId = usePlayedGame()?.generation ?? LATEST_GENERATION;
  const { data: stats } = useSuspenseQuery(catalogStatsOptions({ locale: "fr", generationId }));

  return (
    <PageContainer>
      <HomeHero generationId={generationId} />

      <section aria-labelledby="catalogue-title" className="flex flex-col gap-4 pt-4">
        <h2 id="catalogue-title" className="text-2xl leading-tight display @2xl/page:text-3xl">
          Parcourir
        </h2>
        <CatalogueTiles
          counts={{
            "/pokedex": stats.species,
            "/encyclopedie/attaques": stats.moves,
            "/encyclopedie/talents": stats.abilities,
            "/encyclopedie/objets": stats.items,
            "/encyclopedie/types": stats.types,
          }}
        />
      </section>

      <section aria-labelledby="moment-title" className="flex flex-col gap-4 pt-4">
        <h2 id="moment-title" className="text-2xl leading-tight display @2xl/page:text-3xl">
          En ce moment
        </h2>
        <SubSections>
          <div className="grid items-start gap-4 @4xl/page:grid-cols-2">
            <MyGame />
            <CurrentMeta />
          </div>
        </SubSections>
      </section>

      <footer className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-5 pb-2 text-sm text-muted-foreground">
        <p className="mr-auto">Site de fans, sans lien avec Nintendo ni The Pokémon Company.</p>
        <Link to="/plan-du-site" className="underline-offset-4 hover:underline">
          Plan du site
        </Link>
        <Link to="/credits" className="underline-offset-4 hover:underline">
          Crédits et sources
        </Link>
      </footer>
    </PageContainer>
  );
}
