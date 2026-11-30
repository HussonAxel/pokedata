import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pokedata/ui/components/table";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { PageContainer } from "@/components/page-container";
import { PageEyebrow, PageHeader, PageMeta, PageTitle } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { CustomDexSprite } from "@/features/custom-dex/sprite";
import { customDexLocationOptions, customDexLocationsOptions } from "@/features/custom-dex/queries";
import { customDexSearchSchema } from "@/features/custom-dex/search";
import { TypeBadge } from "@/features/pokedex/type-badge";

export const Route = createFileRoute("/dex-custom/$dexId/lieux/$lieuId/")({
  validateSearch: customDexSearchSchema,
  staticData: { itemsColumn: "dexCustomLieux", detail: true },
  loader: async ({ context, params }) => {
    const [location] = await Promise.all([
      context.queryClient.ensureQueryData(customDexLocationOptions(params.dexId, params.lieuId)),
      context.queryClient.ensureQueryData(customDexLocationsOptions(params.dexId)),
    ]);
    if (!location) throw notFound();
    return { name: location.name, dex: location.dex.title };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.name} · ${loaderData.dex} · Pokedata`
          : "Lieu de capture · Pokedata",
      },
    ],
  }),
  component: Page,
});

function Page() {
  const { dexId, lieuId } = Route.useParams();
  const { data } = useSuspenseQuery(customDexLocationOptions(dexId, lieuId));
  if (!data) return null;

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader>
        <PageEyebrow>lieu ( {data.dex.title} )</PageEyebrow>
        <PageTitle>{data.name}</PageTitle>
        <PageMeta>Taux : probabilité qu’une rencontre de ce mode soit ce Pokémon</PageMeta>
      </PageHeader>
      {data.areas.map((area, areaIndex) =>
        area.seasons.map((season, seasonIndex) =>
          season.groups.map((group, groupIndex) => (
            <Section key={`${areaIndex}-${seasonIndex}-${groupIndex}`}>
              <SectionHeader>
                <SectionTitle>{group.method}</SectionTitle>
                <SectionDescription>
                  {[area.label, season.season ?? "Toute l’année"].filter(Boolean).join(" · ")}
                </SectionDescription>
              </SectionHeader>
              <SectionContent className="overflow-x-auto">
                <Table className="min-w-[32rem]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pokémon</TableHead>
                      <TableHead>Types</TableHead>
                      <TableHead className="text-right">Niveaux</TableHead>
                      <TableHead className="text-right">Taux</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {group.rows.map((row) => (
                      <TableRow key={row.pokemon.identifier}>
                        <TableCell variant="label">
                          <Link
                            to="/dex-custom/$dexId/$pokemonId"
                            params={{ dexId, pokemonId: row.pokemon.identifier }}
                            search={{ onglet: "rencontres" }}
                            className="flex items-center gap-2 hover:underline"
                          >
                            <CustomDexSprite spriteId={row.pokemon.spriteId} />
                            {row.pokemon.fullName}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <span className="flex gap-1 [&_img]:size-5">
                            {row.pokemon.types.map((identifier) => (
                              <TypeBadge key={identifier} identifier={identifier} />
                            ))}
                          </span>
                        </TableCell>
                        <TableCell variant="numeric">
                          {row.minLevel === row.maxLevel
                            ? row.minLevel
                            : `${row.minLevel}–${row.maxLevel}`}
                        </TableCell>
                        <TableCell variant="numeric">{row.rate} %</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </SectionContent>
            </Section>
          )),
        ),
      )}
    </PageContainer>
  );
}
