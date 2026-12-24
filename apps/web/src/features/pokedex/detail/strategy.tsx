import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Suspense, useState } from "react";

import Loader from "@/components/loader";
import {
  Section,
  SectionContent,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { usePokemonDetail } from "@/features/pokedex/detail/context";
import { Chip } from "@/features/pokedex/pokemon-filters";
import { formatFormatName, formatSource } from "@/features/strategy/format";
import { PokemonAnalysis } from "@/features/strategy/pokemon-analysis";
import { pokemonAnalysisOptions, pokemonFormatsOptions } from "@/features/strategy/queries";

/** Les statistiques Smogon commencent avec Diamant et Perle. */
const FIRST_STRATEGY_GENERATION = 4;

/** Onglet Stratégie : analyse dans un format de la génération consultée. */
export function StrategyTab() {
  const { pokemon, gen } = usePokemonDetail();
  const { data } = useSuspenseQuery(pokemonFormatsOptions(pokemon.identifier));
  const formats = data.filter((format) => format.generationId === gen);
  const [selected, setSelected] = useState<string | null>(null);
  // Par défaut, le format où il est le plus joué ; un choix d'une autre génération est ignoré.
  const format =
    formats.find((entry) => entry.id === selected) ??
    [...formats].sort((a, b) => b.usage - a.usage)[0];

  if (!format) {
    return (
      <Section id="strategie">
        <SectionHeader>
          <SectionTitle>Stratégie</SectionTitle>
        </SectionHeader>
        <SectionContent>
          <SectionEmpty>
            {gen < FIRST_STRATEGY_GENERATION
              ? `Smogon ne publie pas de statistiques avant la génération ${FIRST_STRATEGY_GENERATION}.`
              : `Ce Pokémon n’est classé dans aucun format de la génération ${gen}.`}
          </SectionEmpty>
        </SectionContent>
      </Section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Format" className="flex flex-wrap gap-1.5">
          {formats.map((entry) => (
            <Chip
              key={entry.id}
              pressed={entry.id === format.id}
              onClick={() => setSelected(entry.id)}
            >
              {formatFormatName(entry)}{" "}
              <span className="font-mono text-xs opacity-70">#{entry.rank}</span>
            </Chip>
          ))}
        </div>
        <Link
          to="/strategie/formats/$formatId/usages"
          params={{ formatId: format.id }}
          className="text-sm underline underline-offset-4"
        >
          Classement du format
        </Link>
      </div>
      <p className="label-mono text-muted-foreground">{formatSource(format)}</p>
      <Suspense fallback={<Loader />}>
        <FormatAnalysis formatId={format.id} identifier={pokemon.identifier} />
      </Suspense>
    </div>
  );
}

function FormatAnalysis({ formatId, identifier }: { formatId: string; identifier: string }) {
  const { data } = useSuspenseQuery(pokemonAnalysisOptions(formatId, identifier));
  return data ? <PokemonAnalysis data={data} /> : null;
}
