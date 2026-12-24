import { groupBy } from "@pokedata/api/encounters";
import { Badge } from "@pokedata/ui/components/badge";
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

import { EntryBanner } from "@/components/entry-banner";
import { PageContainer } from "@/components/page-container";
import { PageMeta, PageTitle, PageTitleNote } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { locationDetailOptions, locationListOptions } from "@/features/encyclopedia/queries";
import { locationSearchSchema } from "@/features/encyclopedia/search";
import { playedGameIn } from "@/features/played-game/played-game";
import { GAME_VERSIONS, VERSION_GROUPS } from "@/features/pokedex/game-version";
import { Chip } from "@/features/pokedex/pokemon-filters";
import { spriteUrl } from "@/features/pokedex/sprites";
import { TypeBadge } from "@/features/pokedex/type-badge";

/** Sans version dans l'adresse, celle de « ma partie » passe devant la première documentée. */
const detailOptions = (identifier: string, { gen, version }: { gen: number; version?: number }) =>
  locationDetailOptions({
    identifier,
    locale: "fr",
    generationId: gen,
    versionId: version ?? VERSION_GROUPS[playedGameIn(gen) ?? 0]?.versionId,
  });

export const Route = createFileRoute("/encyclopedie/lieux/$lieuId/")({
  validateSearch: locationSearchSchema,
  staticData: { itemsColumn: "lieux", detail: true },
  loaderDeps: ({ search }) => ({ gen: search.gen, version: search.version }),
  loader: async ({ context, params, deps }) => {
    const [detail] = await Promise.all([
      context.queryClient.ensureQueryData(detailOptions(params.lieuId, deps)),
      context.queryClient.ensureQueryData(
        locationListOptions({ locale: "fr", generationId: deps.gen }),
      ),
    ]);
    if (!detail) throw notFound();
    return { name: detail.name };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.name} · Lieux · Pokedata` : "Lieu · Pokedata" }],
  }),
  component: Page,
});

type Encounter = NonNullable<
  ReturnType<typeof useLocationDetail>
>["areas"][number]["encounters"][number];

function useLocationDetail() {
  const { lieuId } = Route.useParams();
  const search = Route.useSearch();
  return useSuspenseQuery(detailOptions(lieuId, search)).data;
}

function Page() {
  const { gen } = Route.useSearch();
  const navigate = Route.useNavigate();
  const data = useLocationDetail();
  if (!data) return null;

  const others = data.generations.filter((generation) => generation !== gen);
  const found = new Set(
    data.areas.flatMap((area) => area.encounters.map((entry) => entry.pokemonId)),
  ).size;

  return (
    <PageContainer className="max-w-5xl">
      <EntryBanner type="water">
        <PageTitle>
          {data.name} <PageTitleNote>Gen {gen}</PageTitleNote>
        </PageTitle>
        <PageMeta>
          {[data.region, found ? `${found} Pokémon sauvages` : null].filter(Boolean).join(" · ")}
        </PageMeta>
      </EntryBanner>

      {data.versions.length > 1 ? (
        <div role="group" aria-label="Choisir une version" className="flex flex-wrap gap-1.5">
          {data.versions.map((id) => (
            <Chip
              key={id}
              pressed={id === data.versionId}
              onClick={() =>
                void navigate({
                  search: (previous) => ({ ...previous, version: id }),
                  replace: true,
                  resetScroll: false,
                })
              }
            >
              {GAME_VERSIONS[id]?.name ?? `Version ${id}`}
            </Chip>
          ))}
        </div>
      ) : null}

      {data.areas.map((area) => (
        <Section key={area.id}>
          <SectionHeader>
            {/* Seule, une zone porte le nom du lieu, déjà en titre de page. */}
            <SectionTitle>{data.areas.length > 1 ? area.name : "Pokémon sauvages"}</SectionTitle>
          </SectionHeader>
          <SectionContent>
            <div className="flex flex-col gap-6">
              {[...groupBy(area.encounters, (entry) => entry.method)].map(
                ([method, encounters]) => (
                  <MethodEncounters
                    key={method}
                    method={method}
                    encounters={encounters}
                    gen={gen}
                  />
                ),
              )}
            </div>
          </SectionContent>
        </Section>
      ))}

      {data.areas.length ? null : (
        <Section>
          <SectionHeader>
            <SectionTitle>Pokémon sauvages</SectionTitle>
          </SectionHeader>
          <SectionContent>
            <SectionEmpty>
              Aucune rencontre connue ici dans les jeux de la génération {gen}.
            </SectionEmpty>
          </SectionContent>
        </Section>
      )}

      {others.length ? (
        <Section id="generations">
          <SectionHeader>
            <SectionTitle>À d’autres époques</SectionTitle>
            <SectionDescription>
              Les Pokémon de ce lieu changent d’une génération à l’autre.
            </SectionDescription>
          </SectionHeader>
          <SectionContent>
            <div className="flex flex-wrap gap-1.5">
              {others.map((generation) => (
                <Badge
                  key={generation}
                  variant="outline"
                  render={
                    <Link
                      to="/encyclopedie/lieux/$lieuId"
                      params={{ lieuId: data.identifier }}
                      search={{ gen: generation }}
                    />
                  }
                >
                  Génération {generation}
                </Badge>
              ))}
            </div>
          </SectionContent>
        </Section>
      ) : null}
    </PageContainer>
  );
}

/** Une méthode de rencontre et ses Pokémon ; la méthode, souvent longue, sert de titre. */
function MethodEncounters({
  method,
  encounters,
  gen,
}: {
  method: string | null;
  encounters: Encounter[];
  gen: number;
}) {
  return (
    <div className="flex flex-col gap-1">
      {method ? <h3 className="font-medium">{method}</h3> : null}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-full">Pokémon</TableHead>
            <TableHead className="@max-xl:hidden">Types</TableHead>
            <TableHead className="text-right">Niveaux</TableHead>
            <TableHead className="text-right">Taux</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {encounters.map((entry) => (
            <TableRow key={entry.pokemonId}>
              <TableCell className="whitespace-normal">
                <div className="flex items-center gap-2">
                  <img
                    src={spriteUrl(entry.pokemonId)}
                    alt=""
                    width={40}
                    height={40}
                    loading="lazy"
                    decoding="async"
                    className="size-10 shrink-0 object-contain"
                  />
                  <div className="flex min-w-0 flex-col">
                    <Link
                      to="/pokedex/$pokemonId"
                      params={{ pokemonId: entry.pokemon.identifier }}
                      search={{ gen, onglet: "rencontres" }}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {entry.pokemon.name}
                    </Link>
                    {entry.conditions.length ? (
                      <span className="text-xs text-muted-foreground">
                        {entry.conditions.join(" · ")}
                      </span>
                    ) : null}
                  </div>
                </div>
              </TableCell>
              <TableCell className="@max-xl:hidden">
                <span className="flex gap-1">
                  {entry.pokemon.types.map((identifier) => (
                    <TypeBadge key={identifier} identifier={identifier} />
                  ))}
                </span>
              </TableCell>
              <TableCell variant="numeric">
                {entry.minLevel === entry.maxLevel
                  ? entry.minLevel
                  : `${entry.minLevel}–${entry.maxLevel}`}
              </TableCell>
              <TableCell variant="numeric">
                {entry.rate === null ? "—" : `${entry.rate} %`}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
