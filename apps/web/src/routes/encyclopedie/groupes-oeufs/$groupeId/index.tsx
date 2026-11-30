import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";

import { CardGrid, CardGridItem } from "@/components/card-grid";
import { PageContainer } from "@/components/page-container";
import { PageEyebrow, PageHeader, PageTitle } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { eggGroupDetailOptions } from "@/features/encyclopedia/queries";
import { encyclopediaSearchSchema } from "@/features/encyclopedia/search";
import { formatVarietyName } from "@/features/pokedex/detail-format";
import { PokemonLinkCard } from "@/features/pokedex/pokemon-link-card";

export const Route = createFileRoute("/encyclopedie/groupes-oeufs/$groupeId/")({
  validateSearch: encyclopediaSearchSchema,
  loaderDeps: ({ search }) => ({ gen: search.gen }),
  loader: async ({ context, params, deps }) => {
    const detail = await context.queryClient.ensureQueryData(
      eggGroupDetailOptions({ identifier: params.groupeId, locale: "fr", generationId: deps.gen }),
    );
    if (!detail) throw notFound();
    return { name: detail.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.name} · Groupes d’œufs · Pokedata`
          : "Groupe d’œufs · Pokedata",
      },
    ],
  }),
  component: Page,
});

function Page() {
  const { groupeId } = Route.useParams();
  const { gen } = Route.useSearch();
  const { data } = useSuspenseQuery(
    eggGroupDetailOptions({ identifier: groupeId, locale: "fr", generationId: gen }),
  );
  if (!data) return null;

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader>
        <PageEyebrow>groupe d’œufs ( génération {gen} )</PageEyebrow>
        <PageTitle>{data.name}</PageTitle>
      </PageHeader>
      <Section id="pokemon">
        <SectionHeader>
          <SectionTitle>Pokémon du groupe</SectionTitle>
          <SectionDescription>
            {data.pokemon.length} espèces en génération {gen} ; elles peuvent se reproduire entre
            elles.
          </SectionDescription>
        </SectionHeader>
        <SectionContent>
          {data.pokemon.length ? (
            <CardGrid>
              {data.pokemon.map((entry) => (
                <CardGridItem key={entry.id}>
                  <PokemonLinkCard
                    pokemonId={entry.id}
                    identifier={entry.identifier}
                    dexNumber={entry.dexNumber}
                    name={formatVarietyName(entry.name, entry.formSuffix)}
                    gen={gen}
                  />
                </CardGridItem>
              ))}
            </CardGrid>
          ) : (
            <SectionEmpty>Aucun Pokémon dans ce groupe en génération {gen}.</SectionEmpty>
          )}
        </SectionContent>
      </Section>
    </PageContainer>
  );
}
