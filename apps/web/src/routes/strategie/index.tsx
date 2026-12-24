import { Button } from "@pokedata/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { z } from "zod";

import { EntryHero } from "@/components/entry-hero";
import { PageContainer } from "@/components/page-container";
import { PageHeader, PageTitle } from "@/components/page-header";
import {
  Section,
  SectionAction,
  SectionContent,
  SectionDescription,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { PageCards } from "@/features/navigation/page-cards";
import { staticPages, type StaticPage } from "@/features/navigation/pages";
import { PokemonArtwork } from "@/features/pokedex/pokemon-artwork";
import { featuredFormats, formatFormatName, formatSource } from "@/features/strategy/format";
import { formatsOptions, formatUsageOptions } from "@/features/strategy/queries";
import { DuoList, UsageList } from "@/features/strategy/usage-list";

const TOP = 10;
const TOP_DUOS = 6;

const TOOL_PATHS: StaticPage["path"][] = [
  "/outils/couverture",
  "/outils/vitesse",
  "/outils/comparateur",
];
const TOOLS = TOOL_PATHS.flatMap((path) => staticPages.find((page) => page.path === path) ?? []);

export const Route = createFileRoute("/strategie/")({
  // Format affiché ; absent ou inconnu, le plus récent.
  validateSearch: z.object({ format: z.string().max(40).optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ format: search.format }),
  loader: async ({ context, deps }) => {
    const formats = await context.queryClient.ensureQueryData(formatsOptions());
    const featured = featuredFormats(formats);
    const format = featured.find((entry) => entry.id === deps.format) ?? featured[0];
    if (format) await context.queryClient.ensureQueryData(formatUsageOptions(format.id));
  },
  head: () => ({
    meta: [
      { title: "Stratégie · Pokedata" },
      {
        name: "description",
        content: "Les Pokémon et les duos les plus joués en combat, d’après les parties du mois.",
      },
    ],
  }),
  component: Page,
});

function Page() {
  const { format: requested } = Route.useSearch();
  const { data: formats } = useSuspenseQuery(formatsOptions());
  const featured = featuredFormats(formats);
  const format = featured.find((entry) => entry.id === requested) ?? featured[0];

  if (!format) {
    return (
      <PageContainer>
        <PageHeader>
          <PageTitle>Stratégie</PageTitle>
        </PageHeader>
        <SectionEmpty>Les statistiques de combat ne sont pas encore chargées.</SectionEmpty>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <FormatOverview formatId={format.id}>
        <nav aria-label="Format affiché" className="flex flex-wrap gap-1.5">
          {featured.map((entry) => (
            <Button
              key={entry.id}
              variant={entry.id === format.id ? "default" : "outline"}
              size="sm"
              nativeButton={false}
              aria-current={entry.id === format.id ? "page" : undefined}
              data-cuelume-select=""
              render={
                <Link to="/strategie" search={{ format: entry.id }} resetScroll={false} replace />
              }
            >
              {formatFormatName(entry, true)}
            </Button>
          ))}
        </nav>
      </FormatOverview>

      <section aria-labelledby="equipe-title" className="flex flex-col gap-3">
        <h2 id="equipe-title" className="text-xl display">
          Préparer son équipe
        </h2>
        <PageCards pages={TOOLS} />
      </section>
    </PageContainer>
  );
}

function FormatOverview({ formatId, children }: { formatId: string; children: ReactNode }) {
  const { data } = useSuspenseQuery(formatUsageOptions(formatId));
  if (!data) return null;
  const { format, entries, duos } = data;
  const podium = entries.slice(0, 3);

  return (
    <>
      <EntryHero
        type="fighting"
        artwork={
          // Le trio de tête, dans l'ordre d'un podium.
          <div aria-hidden="true" className="flex items-end">
            {[podium[1], podium[0], podium[2]].map((entry, index) =>
              entry ? (
                <PokemonArtwork
                  key={entry.id}
                  pokemonId={entry.id}
                  surface="none"
                  className={
                    index === 1
                      ? "size-32 @3xl:size-44 @5xl:size-60"
                      : "size-24 @3xl:size-28 @5xl:size-40"
                  }
                />
              ) : null,
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <PageHeader>
            <PageTitle>Ce qui se joue en ce moment</PageTitle>
            <p className="text-muted-foreground">
              {formatFormatName(format, true)}, d’après {formatSource(format)}.
            </p>
          </PageHeader>
          {children}
        </div>
      </EntryHero>

      <div className="grid items-start gap-4 @4xl/page:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Section id="usages">
          <SectionHeader>
            <SectionTitle>Les plus joués</SectionTitle>
            <SectionDescription>Part des équipes où figure chaque Pokémon.</SectionDescription>
            <SectionAction>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={
                  <Link to="/strategie/formats/$formatId/usages" params={{ formatId: format.id }} />
                }
              >
                Les {entries.length}
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
            </SectionAction>
          </SectionHeader>
          <SectionContent>
            <UsageList formatId={format.id} entries={entries.slice(0, TOP)} />
          </SectionContent>
        </Section>

        <div className="flex flex-col gap-4">
          <Section id="duos">
            <SectionHeader>
              <SectionTitle>Duos les plus joués</SectionTitle>
              <SectionDescription>Part des équipes qui jouent les deux.</SectionDescription>
              <SectionAction>
                <Button
                  variant="ghost"
                  size="sm"
                  nativeButton={false}
                  render={
                    <Link
                      to="/strategie/formats/$formatId/cores"
                      params={{ formatId: format.id }}
                    />
                  }
                >
                  Tous
                  <ArrowRightIcon data-icon="inline-end" />
                </Button>
              </SectionAction>
            </SectionHeader>
            <SectionContent>
              {duos.length ? (
                <DuoList
                  formatId={format.id}
                  duos={duos.slice(0, TOP_DUOS)}
                  entries={entries}
                  className="-my-1 flex flex-col divide-y"
                />
              ) : (
                <SectionEmpty>Pas assez de données pour ce format.</SectionEmpty>
              )}
            </SectionContent>
          </Section>
          <Section id="formats">
            <SectionHeader>
              <SectionTitle>Un autre format ?</SectionTitle>
              <SectionDescription>
                De la quatrième génération à Pokémon Champions, en simple comme en double.
              </SectionDescription>
            </SectionHeader>
            <SectionContent>
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link to="/strategie/formats" />}
              >
                Tous les formats
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
            </SectionContent>
          </Section>
        </div>
      </div>
    </>
  );
}
