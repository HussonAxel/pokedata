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
import { formatFormatName, formatShare, formatSource } from "@/features/strategy/format";
import { PokemonAnalysis } from "@/features/strategy/pokemon-analysis";
import { pokemonAnalysisOptions, pokemonFormatsOptions } from "@/features/strategy/queries";
import { ShareBar } from "@/features/strategy/share-bar";

/** Les statistiques Smogon commencent avec Diamant et Perle. */
const FIRST_STRATEGY_GENERATION = 4;

const emptyMessage = (gen: number) =>
  gen < FIRST_STRATEGY_GENERATION
    ? `Smogon ne publie pas de statistiques avant la génération ${FIRST_STRATEGY_GENERATION}.`
    : `Ce Pokémon n’est classé dans aucun format de la génération ${gen}.`;

/** Formats de la génération consultée où il est classé, le plus joué d'abord. */
function useRankedFormats() {
  const { pokemon, gen } = usePokemonDetail();
  const { data } = useSuspenseQuery(pokemonFormatsOptions(pokemon.identifier));
  return data.filter((format) => format.generationId === gen).sort((a, b) => b.usage - a.usage);
}

/** Nombre de formats montrés dans le résumé ; tous sont dans la partie « En combat ». */
const SUMMARY_FORMATS = 3;

/** En combat, d'un coup d'œil : où il est joué, et combien. */
export function CombatSummary() {
  const { pokemon, gen } = usePokemonDetail();
  const formats = useRankedFormats();

  return (
    <Section id="usage">
      <SectionHeader>
        <SectionTitle>En combat</SectionTitle>
      </SectionHeader>
      <SectionContent>
        {formats.length ? (
          <ul className="-my-2 flex flex-col">
            {formats.slice(0, SUMMARY_FORMATS).map((format) => (
              <li key={format.id}>
                <Link
                  to="/strategie/formats/$formatId/pokemon/$pokemonId"
                  params={{ formatId: format.id, pokemonId: pokemon.identifier }}
                  className="-mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-xl px-3 py-2 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="truncate font-semibold">{formatFormatName(format)}</span>
                  <span className="text-sm tabular-nums">
                    <span className="text-muted-foreground">
                      {format.rank === 1 ? "1er" : `${format.rank}e`} ·{" "}
                    </span>
                    <span className="font-semibold">{formatShare(format.usage)}</span>
                  </span>
                  <ShareBar share={format.usage} className="col-span-full" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <SectionEmpty>{emptyMessage(gen)}</SectionEmpty>
        )}
      </SectionContent>
    </Section>
  );
}

/** Partie « En combat » : analyse dans un format de la génération consultée. */
export function StrategyTab() {
  const { pokemon, gen } = usePokemonDetail();
  const formats = useRankedFormats();
  const [selected, setSelected] = useState<string | null>(null);
  // Par défaut, le format où il est le plus joué ; un choix d'une autre génération est ignoré.
  const format = formats.find((entry) => entry.id === selected) ?? formats[0];

  if (!format) {
    return (
      <Section id="strategie">
        <SectionHeader>
          <SectionTitle>En combat</SectionTitle>
        </SectionHeader>
        <SectionContent>
          <SectionEmpty>{emptyMessage(gen)}</SectionEmpty>
        </SectionContent>
      </Section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Format" className="flex flex-wrap gap-1.5">
          {formats.map((entry) => (
            <Chip
              key={entry.id}
              pressed={entry.id === format.id}
              onClick={() => setSelected(entry.id)}
            >
              {formatFormatName(entry)}{" "}
              <span className="tabular-nums opacity-70">#{entry.rank}</span>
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
      <p className="text-sm text-muted-foreground">{formatSource(format)}</p>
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
