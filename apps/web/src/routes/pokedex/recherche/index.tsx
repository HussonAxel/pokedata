import { Button } from "@pokedata/ui/components/button";
import { keepPreviousData, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useDeferredValue, useMemo } from "react";

import { GenerationSelect } from "@/components/generation-select";
import { PageContainer } from "@/components/page-container";
import { PageHeader, PageTitle } from "@/components/page-header";
import {
  Section,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { Criteria } from "@/features/advanced-search/criteria";
import { VarietyTable } from "@/features/advanced-search/results";
import {
  advancedSearchSchema,
  filterVarieties,
  parseMoves,
  parseStatRanges,
  sortVarieties,
  STAT_IDENTIFIERS,
  type AdvancedSearch,
} from "@/features/advanced-search/search";
import { moveListOptions, talentListOptions } from "@/features/encyclopedia/queries";
import {
  pokedexMatchingOptions,
  pokedexReferenceOptions,
  pokedexVarietiesOptions,
} from "@/features/pokedex/queries";
import { parseTypes } from "@/features/pokedex/search";
import { FIRST_ABILITY_GENERATION } from "@/features/pokedex/generation";

/** Le serveur n'est interrogé que pour un talent ou une attaque ; `null` : rien à demander. */
function matchingInput({
  gen,
  talent,
  attaques,
}: Pick<AdvancedSearch, "gen" | "talent" | "attaques">) {
  const moves = parseMoves(attaques);
  return talent || moves.length ? { generationId: gen, moves, ability: talent } : null;
}

export const Route = createFileRoute("/pokedex/recherche/")({
  validateSearch: advancedSearchSchema,
  loaderDeps: ({ search: { gen, talent, attaques } }) => ({ gen, talent, attaques }),
  loader: async ({ context, deps }) => {
    const scope = { locale: "fr" as const, generationId: deps.gen };
    const matching = matchingInput(deps);
    await Promise.all([
      context.queryClient.ensureQueryData(pokedexVarietiesOptions(scope)),
      context.queryClient.ensureQueryData(pokedexReferenceOptions(scope)),
      context.queryClient.ensureQueryData(moveListOptions(scope)),
      context.queryClient.ensureQueryData(talentListOptions(scope)),
      matching ? context.queryClient.ensureQueryData(pokedexMatchingOptions(matching)) : null,
    ]);
  },
  head: () => ({ meta: [{ title: "Recherche avancée · Pokedata" }] }),
  component: Page,
});

/** De quoi comprendre d'un clic ce que la page sait faire. */
const EXAMPLES: { label: string; search: Partial<AdvancedSearch> }[] = [
  {
    label: "Eau, 100 de Vitesse, Laser Glace",
    search: { type: "water", stats: "speed_100-", attaques: "ice-beam" },
  },
  {
    label: "Talent Lévitation, trié par total",
    search: { talent: "levitate", tri: "total" },
  },
  {
    label: "Danse Lames, Séisme, 110 d’Attaque",
    search: { attaques: "swords-dance,earthquake", stats: "attack_110-", tri: "attack" },
  },
];

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const scope = { locale: "fr" as const, generationId: search.gen };
  const { data: varieties } = useSuspenseQuery(pokedexVarietiesOptions(scope));
  const { data: reference } = useSuspenseQuery(pokedexReferenceOptions(scope));

  const matching = matchingInput(search);
  const { data: ids, isPlaceholderData } = useQuery({
    ...pokedexMatchingOptions(
      matching ?? { generationId: search.gen, moves: [], ability: undefined },
    ),
    enabled: matching !== null,
    placeholderData: keepPreviousData,
  });

  const stats = STAT_IDENTIFIERS.filter(
    (stat) => stat === "total" || varieties.entries[0]?.stats[stat] !== undefined,
  );

  const types = useMemo(() => {
    const known = new Set(varieties.entries.flatMap((entry) => entry.types));
    return reference.types.filter((entry) => known.has(entry.identifier));
  }, [varieties.entries, reference.types]);

  // La frappe d'une borne reste fluide : le filtre porte sur une valeur différée.
  const { type, stats: ranges, tri } = useDeferredValue(search);
  const rows = useMemo(
    () =>
      sortVarieties(
        filterVarieties(varieties.entries, {
          types: parseTypes(type),
          ranges: parseStatRanges(ranges),
          ids: matching ? new Set(ids) : null,
        }),
        tri,
      ),
    // `matching` est reconstruit à chaque rendu : seule sa présence compte ici.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [varieties.entries, type, ranges, tri, ids, matching === null],
  );

  const active = matching !== null || Boolean(search.type || search.stats);
  const update = (patch: Partial<AdvancedSearch>) =>
    void navigate({
      search: (previous) => ({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    });

  return (
    <PageContainer className="max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <PageHeader>
          <PageTitle>Recherche avancée</PageTitle>
          <p className="text-muted-foreground">
            Croisez les critères : seuls les Pokémon qui les remplissent tous sont affichés.
          </p>
        </PageHeader>
        <GenerationSelect
          value={search.gen}
          generations={reference.generations.map((entry) => entry.id)}
          onValueChange={(gen) => update({ gen })}
        />
      </div>

      {/* Les résultats restent sous les yeux pendant qu'on règle les critères. */}
      <div className="grid gap-8 @5xl:grid-cols-[17rem_minmax(0,1fr)] @5xl:items-start @5xl:gap-5">
        {/* 10rem : l'en-tête du site et les marges autour de la zone défilante. La marge de 1 rend
            au panneau son liseré, que le défilement couperait. */}
        <div className="min-w-0 @5xl:sticky @5xl:top-4 @5xl:-m-1 @5xl:max-h-[calc(100dvh-10rem)] @5xl:overflow-y-auto @5xl:p-1">
          <Criteria
            search={search}
            types={types}
            stats={stats}
            resultCount={rows.length}
            onChange={update}
            onReset={
              active
                ? () =>
                    update({
                      type: undefined,
                      talent: undefined,
                      attaques: undefined,
                      stats: undefined,
                    })
                : undefined
            }
          />
        </div>

        <Section id="resultats" aria-busy={isPlaceholderData}>
          <SectionHeader>
            <SectionTitle>Résultats</SectionTitle>
            <SectionDescription aria-live="polite">
              {rows.length.toLocaleString("fr-FR")} Pokémon
              {active ? "" : ", formes et Méga-Évolutions comprises"} en génération {search.gen}.
            </SectionDescription>
          </SectionHeader>
          <SectionContent>
            <div className="flex flex-col gap-4">
              {active ? null : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="label-mono text-muted-foreground">Exemples</span>
                  {EXAMPLES.filter(
                    (example) => !example.search.talent || search.gen >= FIRST_ABILITY_GENERATION,
                  ).map((example) => (
                    <Button
                      key={example.label}
                      variant="outline"
                      size="sm"
                      nativeButton={false}
                      render={
                        <Link
                          to="/pokedex/recherche"
                          search={{ gen: search.gen, ...example.search }}
                          resetScroll={false}
                        />
                      }
                    >
                      {example.label}
                    </Button>
                  ))}
                </div>
              )}
              {rows.length ? (
                <VarietyTable
                  // Une nouvelle recherche repart de la première page.
                  key={[search.gen, type, ranges, search.talent, search.attaques].join()}
                  rows={rows}
                  stats={stats}
                  sort={search.tri}
                  gen={search.gen}
                  onSort={(next) => update({ tri: next })}
                />
              ) : (
                <SectionEmpty>
                  Aucun Pokémon ne remplit tous ces critères. Retirez-en un pour élargir la
                  recherche.
                </SectionEmpty>
              )}
            </div>
          </SectionContent>
        </Section>
      </div>
    </PageContainer>
  );
}
