import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import { formatVarietyName } from "@/features/pokedex/detail-format";
import { FormatHeader } from "@/features/strategy/format-header";
import { PokemonAnalysis } from "@/features/strategy/pokemon-analysis";
import { pokemonAnalysisOptions } from "@/features/strategy/queries";

export const Route = createFileRoute("/strategie/formats/$formatId/pokemon/$pokemonId/")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(
      pokemonAnalysisOptions(params.formatId, params.pokemonId),
    );
    if (!data?.pokemon) throw notFound();
    return {
      name: `${formatVarietyName(data.pokemon.name, data.pokemon.formSuffix)} · G${data.format.generationId} ${data.format.name}`,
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
      <FormatHeader
        format={data.format}
        title={formatVarietyName(data.pokemon.name, data.pokemon.formSuffix)}
      />
      <Link
        to="/pokedex/$pokemonId"
        params={{ pokemonId }}
        search={{ gen: data.format.generationId }}
        className="self-start text-sm underline underline-offset-4"
      >
        Voir la fiche du Pokédex
      </Link>
      <PokemonAnalysis data={data} />
    </PageContainer>
  );
}
