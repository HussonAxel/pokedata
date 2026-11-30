import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import { SectionEmpty } from "@/components/section";
import { formatVarietyName } from "@/features/pokedex/detail-format";
import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";
import { formatShare } from "@/features/strategy/format";
import { FormatHeader } from "@/features/strategy/format-header";
import { formatUsageOptions } from "@/features/strategy/queries";

export const Route = createFileRoute("/strategie/formats/$formatId/cores/")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(formatUsageOptions(params.formatId));
    if (!data) throw notFound();
    return { name: `G${data.format.generationId} ${data.format.name}` };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `Duos ${loaderData?.name ?? ""} · Pokedata` }],
  }),
  component: Page,
});

function Page() {
  const { formatId } = Route.useParams();
  const { data } = useSuspenseQuery(formatUsageOptions(formatId));
  if (!data) return null;
  const byId = new Map(data.entries.map((entry) => [entry.id, entry]));

  return (
    <PageContainer className="max-w-5xl">
      <FormatHeader format={data.format} title="Duos les plus joués" />
      {data.duos.length ? (
        <ol className="grid gap-3 @3xl:grid-cols-2">
          {data.duos.map(({ members, share }) => (
            <li
              key={members.join("-")}
              className="flex items-center justify-between gap-3 rounded-lg border p-3"
            >
              <div className="flex min-w-0 flex-col">
                {members.map((id) => {
                  const entry = byId.get(id);
                  return entry ? (
                    <Link
                      key={id}
                      to="/strategie/formats/$formatId/pokemon/$pokemonId"
                      params={{ formatId, pokemonId: entry.identifier }}
                      className="flex items-center gap-2 hover:underline [&_img]:size-10"
                    >
                      <PokemonSprite pokemonId={id} />
                      <span className="truncate">
                        {formatVarietyName(entry.name, entry.formSuffix)}
                      </span>
                    </Link>
                  ) : null;
                })}
              </div>
              <span
                className="font-mono text-sm tabular-nums"
                title="Part des équipes qui jouent les deux"
              >
                {formatShare(share)}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <SectionEmpty>Pas assez de données pour ce format.</SectionEmpty>
      )}
    </PageContainer>
  );
}
