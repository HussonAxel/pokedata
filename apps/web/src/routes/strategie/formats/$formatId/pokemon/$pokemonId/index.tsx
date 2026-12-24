import { Button } from "@pokedata/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import { PageHeader, PageMeta, PageTitle } from "@/components/page-header";
import { PokemonArtwork } from "@/features/pokedex/pokemon-artwork";
import { formatFormatName, formatSource } from "@/features/strategy/format";
import { PokemonAnalysis } from "@/features/strategy/pokemon-analysis";
import { pokemonAnalysisOptions } from "@/features/strategy/queries";

export const Route = createFileRoute("/strategie/formats/$formatId/pokemon/$pokemonId/")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(
      pokemonAnalysisOptions(params.formatId, params.pokemonId),
    );
    if (!data?.pokemon) throw notFound();
    return {
      name: `${data.pokemon.name} · ${formatFormatName(data.format, true)}`,
    };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.name ?? "Analyse"} · Pokedata` }],
  }),
  component: Page,
});

function Page() {
  const { formatId, pokemonId } = Route.useParams();
  const { data } = useSuspenseQuery(pokemonAnalysisOptions(formatId, pokemonId));
  if (!data?.pokemon) return null;

  return (
    <PageContainer className="max-w-5xl">
      <div className="flex items-center gap-4">
        <PokemonArtwork
          pokemonId={data.pokemon.id}
          surface="none"
          className="size-24 @2xl:size-32"
        />
        <PageHeader>
          <PageTitle>{data.pokemon.name}</PageTitle>
          <PageMeta>
            {formatFormatName(data.format, true)} · {formatSource(data.format)}
          </PageMeta>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={
                <Link
                  to="/pokedex/$pokemonId"
                  params={{ pokemonId }}
                  search={{ gen: data.format.generationId }}
                />
              }
            >
              Fiche du Pokédex
            </Button>
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link to="/strategie/formats/$formatId/usages" params={{ formatId }} />}
            >
              Classement du format
            </Button>
          </div>
        </PageHeader>
      </div>
      <PokemonAnalysis data={data} />
    </PageContainer>
  );
}
