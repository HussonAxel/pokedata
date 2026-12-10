import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { PageContainer } from "@/components/page-container";
import { PageEyebrow, PageHeader, PageTitle } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { VersionGroupBadge } from "@/features/pokedex/game-version";
import { PokemonLinkCard } from "@/features/pokedex/pokemon-link-card";
import { regionalDexDetailOptions, regionalDexListOptions } from "@/features/pokedex/queries";
import { listSearchSchema } from "@/features/pokedex/search";

export const Route = createFileRoute("/pokedex/regionaux/$pokedexId/")({
  validateSearch: listSearchSchema,
  staticData: { itemsColumn: "regionaux", detail: true },
  loader: async ({ context, params }) => {
    const [detail] = await Promise.all([
      context.queryClient.ensureQueryData(regionalDexDetailOptions(params.pokedexId)),
      context.queryClient.ensureQueryData(regionalDexListOptions()),
    ]);
    if (!detail) throw notFound();
    return { name: detail.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.name} · Pokédex régionaux · Pokedata`
          : "Pokédex régional · Pokedata",
      },
    ],
  }),
  component: Page,
});

function Page() {
  const { pokedexId } = Route.useParams();
  const { data } = useSuspenseQuery(regionalDexDetailOptions(pokedexId));
  if (!data) return null;

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader>
        <PageEyebrow>pokédex régional ( {data.entries.length} )</PageEyebrow>
        <PageTitle>{data.name}</PageTitle>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {data.versionGroupIds.map((id) => (
            <VersionGroupBadge key={id} versionGroupId={id} />
          ))}
        </div>
      </PageHeader>
      <Section id="pokemon">
        <SectionHeader>
          <SectionTitle>Pokémon</SectionTitle>
          <SectionDescription>
            {data.description ?? `${data.entries.length} Pokémon, dans l’ordre du Pokédex.`}
          </SectionDescription>
        </SectionHeader>
        <SectionContent>
          <CardGrid>
            {data.entries.map((entry) => (
              <CardGridItem key={entry.identifier}>
                <PokemonLinkCard
                  pokemonId={entry.pokemonId}
                  identifier={entry.identifier}
                  dexNumber={entry.number}
                  name={entry.name}
                  gen={data.generationId}
                />
              </CardGridItem>
            ))}
          </CardGrid>
        </SectionContent>
      </Section>
    </PageContainer>
  );
}
