import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pokedata/ui/components/table";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import { formatVarietyName } from "@/features/pokedex/detail-format";
import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";
import { formatShare } from "@/features/strategy/format";
import { FormatHeader } from "@/features/strategy/format-header";
import { formatUsageOptions } from "@/features/strategy/queries";

export const Route = createFileRoute("/strategie/formats/$formatId/usages/")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(formatUsageOptions(params.formatId));
    if (!data) throw notFound();
    return { name: `G${data.format.generationId} ${data.format.name}` };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `Usages ${loaderData?.name ?? ""} · Pokedata` }],
  }),
  component: Page,
});

function Page() {
  const { formatId } = Route.useParams();
  const { data } = useSuspenseQuery(formatUsageOptions(formatId));
  if (!data) return null;

  return (
    <PageContainer className="max-w-5xl">
      <FormatHeader format={data.format} title="Statistiques d’usage" />
      <Table className="min-w-[24rem]">
        <TableHeader>
          <TableRow>
            <TableHead className="text-right">Rang</TableHead>
            <TableHead>Pokémon</TableHead>
            <TableHead className="text-right">Usage</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.entries.map((entry) => (
            <TableRow key={entry.id}>
              <TableCell variant="numeric">{entry.rank}</TableCell>
              <TableCell variant="label">
                <Link
                  to="/strategie/formats/$formatId/pokemon/$pokemonId"
                  params={{ formatId, pokemonId: entry.identifier }}
                  className="flex items-center gap-2 hover:underline [&_img]:size-8"
                >
                  <PokemonSprite pokemonId={entry.id} />
                  {formatVarietyName(entry.name, entry.formSuffix)}
                </Link>
              </TableCell>
              <TableCell variant="numeric">{formatShare(entry.usage)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </PageContainer>
  );
}
