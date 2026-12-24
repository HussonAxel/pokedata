import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type LinkProps } from "@tanstack/react-router";

import { Habitat } from "@/components/habitat";
import { PageContainer } from "@/components/page-container";
import { catalogFeaturedOptions, catalogStatsOptions } from "@/features/encyclopedia/queries";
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

  const catalogue: { label: string; count: number; type: string; to: LinkProps["to"] }[] = [
    { label: "Pokémon", count: stats.pokemon, type: "grass", to: "/pokedex" },
    { label: "Attaques", count: stats.moves, type: "fire", to: "/encyclopedie/attaques" },
    { label: "Talents", count: stats.abilities, type: "psychic", to: "/encyclopedie/talents" },
    { label: "Objets", count: stats.items, type: "electric", to: "/encyclopedie/objets" },
    { label: "Types", count: stats.types, type: "ice", to: "/encyclopedie/types" },
  ];

  return (
    <PageContainer>
      <HomeHero generationId={generationId} />

      <div className="grid items-start gap-4 @4xl/page:grid-cols-2">
        <MyGame />
        <CurrentMeta />
      </div>

      <section aria-labelledby="catalogue-title" className="flex flex-col gap-3">
        <h2 id="catalogue-title" className="text-xl display">
          Tout le catalogue
        </h2>
        <ul className="grid grid-cols-2 gap-3 @2xl/page:grid-cols-3 @4xl/page:grid-cols-5">
          {catalogue.map(({ label, count, type, to }) => (
            <li key={label} className="@max-2xl/page:last:col-span-2">
              <Link
                to={to}
                data-cuelume-navigate=""
                className="group block rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Habitat type={type} className="flex h-32 flex-col rounded-3xl p-4">
                  <span className="text-lg leading-tight display group-hover:underline">
                    {label}
                  </span>
                  <span className="text-sm tabular-nums">{count.toLocaleString("fr-FR")}</span>
                </Habitat>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <footer className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-5 pb-2 text-sm text-muted-foreground">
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
