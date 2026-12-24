import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { PageContainer } from "@/components/page-container";
import { StickyTabsBar } from "@/components/sticky-tabs-bar";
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
import { CUSTOM_DEX_TABS, customDexSearchSchema } from "@/features/custom-dex/search";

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
  const { onglet = "apercu" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(customDexPokemonOptions(dexId, pokemonId));
  if (!data) return null;

  const selectTab = (value: string) => {
    const tab = CUSTOM_DEX_TABS.find(([id]) => id === value)?.[0];
    if (!tab) return;
    void navigate({
      search: (previous) => ({ ...previous, onglet: tab }),
      replace: true,
      resetScroll: false,
    });
  };

  return (
    <PageContainer>
      <CustomDexHero pokemon={data} />
      <Tabs value={onglet} onValueChange={selectTab} className="relative flex flex-col gap-2">
        <StickyTabsBar
          tab={onglet}
          reminder={
            <>
              <span className="max-w-48 truncate @max-lg:hidden">{data.fullName}</span>
              <span className="[&_img]:size-8">
                <CustomDexSprite spriteId={data.spriteId} />
              </span>
            </>
          }
        >
          <TabsList aria-label="Sections de la fiche">
            {CUSTOM_DEX_TABS.map(([id, label]) => (
              <TabsTrigger key={id} value={id}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </StickyTabsBar>
        <TabsContent value="apercu" className="flex flex-col gap-6">
          <PowerFormNotice pokemon={data} />
          <CustomDexAbilities pokemon={data} />
          <div className="grid items-start gap-6 @min-[48rem]:grid-cols-2">
            <CustomDexStats pokemon={data} />
            <CustomDexFacts pokemon={data} />
          </div>
        </TabsContent>
        <TabsContent value="attaques" lazy className="flex flex-col gap-6">
          <CustomDexMoves pokemon={data} />
        </TabsContent>
        <TabsContent value="famille" lazy className="flex flex-col gap-6">
          <CustomDexFamily pokemon={data} />
        </TabsContent>
        <TabsContent value="rencontres" lazy className="flex flex-col gap-6">
          <CustomDexEncounters pokemon={data} />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
