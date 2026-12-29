import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense, type ReactNode } from "react";

import Loader from "@/components/loader";
import { PageContainer } from "@/components/page-container";
import { SectionLink, PageSections } from "@/components/page-sections";
import { missingEntry } from "@/features/played-game/missing-entry";
import { playedGameIn } from "@/features/played-game/played-game";
import {
  EggGroupsSection,
  ReproductionSection,
  TrainingSection,
} from "@/features/pokedex/detail/breeding";
import { PokemonDetailProvider, usePokemonDetail } from "@/features/pokedex/detail/context";
import { EncountersSection } from "@/features/pokedex/detail/encounters";
import { EvolutionSection } from "@/features/pokedex/detail/evolutions";
import { HistorySection } from "@/features/pokedex/detail/history";
import { MediaSection } from "@/features/pokedex/detail/media";
import { MovesSection } from "@/features/pokedex/detail/moves";
import {
  AbilitiesSection,
  DescriptionSection,
  StatsSection,
  TypeRelationsSection,
} from "@/features/pokedex/detail/overview";
import { PokemonHero } from "@/features/pokedex/detail/pokemon-hero";
import { CombatSummary, StrategyTab } from "@/features/pokedex/detail/strategy";
import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";
import {
  pokedexDetailOptions,
  pokedexIndexOptions,
  pokedexReferenceOptions,
} from "@/features/pokedex/queries";
import { POKEMON_TABS, pokemonSearchSchema, type PokemonTab } from "@/features/pokedex/search";
import { pokemonFormatsOptions } from "@/features/strategy/queries";

export const Route = createFileRoute("/pokedex/$pokemonId/")({
  validateSearch: pokemonSearchSchema,
  // La liste peut s'ouvrir à côté de la fiche : mêmes données que `/pokedex`.
  staticData: { itemsColumn: "pokemon", detail: true },
  loaderDeps: ({ search }) => ({ gen: search.gen }),
  loader: async ({ context, params, deps }) => {
    const scope = { locale: "fr" as const, generationId: deps.gen };

    const [detail] = await Promise.all([
      context.queryClient.ensureQueryData(
        pokedexDetailOptions({ identifier: params.pokemonId, ...scope }),
      ),
      context.queryClient.ensureQueryData(pokemonFormatsOptions(params.pokemonId)),
      context.queryClient.ensureQueryData(pokedexIndexOptions(scope)),
      context.queryClient.ensureQueryData(pokedexReferenceOptions(scope)),
    ]);

    // Identifiant inconnu, ou variété qui n'existait pas à cette génération.
    if (!detail) throw missingEntry(deps.gen);

    return { name: detail.name };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.name} · Pokedata` : "Fiche Pokémon · Pokedata" }],
  }),
  component: Page,
});

/** Contenu de chaque partie ; les plus lourdes attendent d'approcher de l'écran. */
const SECTIONS: Record<PokemonTab, { title?: string; content: ReactNode; deferred?: boolean }> = {
  apercu: {
    content: (
      <div className="grid items-start gap-4 @3xl/page:grid-cols-2 @5xl/page:grid-cols-3">
        <StatsSection />
        <TypeRelationsSection />
        <div className="flex flex-col gap-4 @max-5xl/page:@3xl/page:col-span-2 @max-5xl/page:@3xl/page:grid @max-5xl/page:@3xl/page:grid-cols-2">
          <AbilitiesSection />
          <CombatSummary />
        </div>
      </div>
    ),
  },
  famille: { title: "Évolutions et formes", content: <EvolutionSection /> },
  attaques: { title: "Attaques apprises", content: <MovesSection />, deferred: true },
  strategie: {
    content: (
      <Suspense fallback={<Loader />}>
        <StrategyTab />
      </Suspense>
    ),
    deferred: true,
  },
  rencontres: { content: <EncountersSection />, deferred: true },
  elevage: {
    content: (
      <div className="grid items-start gap-4 @3xl/page:grid-cols-2">
        <TrainingSection />
        <div className="flex flex-col gap-4">
          <ReproductionSection />
          <EggGroupsSection />
        </div>
      </div>
    ),
  },
  medias: {
    content: (
      <>
        <DescriptionSection />
        <HistorySection />
        <MediaSection />
      </>
    ),
    deferred: true,
  },
};

const PAGE_SECTIONS = POKEMON_TABS.map(([id, label]) => ({ id, label, ...SECTIONS[id] }));

function Page() {
  const { pokemonId } = Route.useParams();
  const { gen, jeu, onglet } = Route.useSearch();
  const { data } = useSuspenseQuery(
    pokedexDetailOptions({ identifier: pokemonId, locale: "fr", generationId: gen }),
  );

  if (!data) return null;

  return (
    <PokemonDetailProvider pokemon={data} gen={gen} game={jeu ?? playedGameIn(gen)}>
      {/* La teinte du type principal colore les barres de toute la fiche. */}
      <PageContainer data-type={data.types[0]?.identifier}>
        <PokemonHero />
        <PageSections
          label="Parties de la fiche"
          target={onglet}
          sections={PAGE_SECTIONS}
          link={(id) => (
            <SectionLink
              from={Route.fullPath}
              to="."
              search={(previous) => ({ ...previous, onglet: id })}
              replace
              resetScroll={false}
            />
          )}
          reminder={<PokemonReminder />}
        />
      </PageContainer>
    </PokemonDetailProvider>
  );
}

function PokemonReminder() {
  const { pokemon, shiny } = usePokemonDetail();
  return (
    <>
      <span className="[&_img]:size-8">
        <PokemonSprite pokemonId={pokemon.id} shiny={shiny} />
      </span>
      <span className="max-w-48 truncate">{pokemon.name}</span>
    </>
  );
}
