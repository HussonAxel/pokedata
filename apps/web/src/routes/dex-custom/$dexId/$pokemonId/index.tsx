import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { PageContainer } from "@/components/page-container";
import { SectionLink, PageSections } from "@/components/page-sections";
import {
  CustomDexAbilities,
  CustomDexEncounters,
  CustomDexFacts,
  CustomDexFamily,
  CustomDexHero,
  CustomDexMoves,
  CustomDexStats,
  PowerFormNotice,
} from "@/features/custom-dex/detail";
import { customDexIndexOptions, customDexPokemonOptions } from "@/features/custom-dex/queries";
import { CustomDexSprite } from "@/features/custom-dex/sprite";
import {
  CUSTOM_DEX_TABS,
  customDexSearchSchema,
  type CustomDexTab,
} from "@/features/custom-dex/search";

export const Route = createFileRoute("/dex-custom/$dexId/$pokemonId/")({
  validateSearch: customDexSearchSchema,
  // La liste du jeu reste affichée à côté de la fiche.
  staticData: { itemsColumn: "dexCustom", detail: true },
  loader: async ({ context, params }) => {
    const [pokemon] = await Promise.all([
      context.queryClient.ensureQueryData(customDexPokemonOptions(params.dexId, params.pokemonId)),
      context.queryClient.ensureQueryData(customDexIndexOptions(params.dexId)),
    ]);
    if (!pokemon) throw notFound();
    return { name: pokemon.fullName, dex: pokemon.dex.title };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.name} · ${loaderData.dex} · Pokedata`
          : "Fiche du dex custom · Pokedata",
      },
    ],
  }),
  component: Page,
});

function Page() {
  const { dexId, pokemonId } = Route.useParams();
  const { onglet } = Route.useSearch();
  const { data } = useSuspenseQuery(customDexPokemonOptions(dexId, pokemonId));
  if (!data) return null;

  const contents: Record<CustomDexTab, { content: ReactNode; deferred?: boolean }> = {
    apercu: {
      content: (
        <>
          <PowerFormNotice pokemon={data} />
          <div className="grid items-start gap-4 @3xl/page:grid-cols-2 @5xl/page:grid-cols-3">
            <CustomDexStats pokemon={data} />
            <CustomDexAbilities pokemon={data} />
            <CustomDexFacts pokemon={data} />
          </div>
        </>
      ),
    },
    attaques: { content: <CustomDexMoves pokemon={data} />, deferred: true },
    famille: { content: <CustomDexFamily pokemon={data} /> },
    rencontres: { content: <CustomDexEncounters pokemon={data} />, deferred: true },
  };

  return (
    <PageContainer data-type={data.types[0]}>
      <CustomDexHero pokemon={data} />
      <PageSections
        label="Parties de la fiche"
        target={onglet}
        sections={CUSTOM_DEX_TABS.map(([id, label]) => ({ id, label, ...contents[id] }))}
        link={(id) => (
          <SectionLink
            from={Route.fullPath}
            to="."
            search={(previous) => ({ ...previous, onglet: id })}
            replace
            resetScroll={false}
          />
        )}
        reminder={
          <>
            <span className="[&_img]:size-8">
              <CustomDexSprite spriteId={data.spriteId} />
            </span>
            <span className="max-w-48 truncate">{data.fullName}</span>
          </>
        }
      />
    </PageContainer>
  );
}
