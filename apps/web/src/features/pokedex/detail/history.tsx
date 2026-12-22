import { Badge } from "@pokedata/ui/components/badge";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import {
  Section,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { STAT_LABELS } from "@/features/pokedex/detail-format";
import { usePokemonDetail } from "@/features/pokedex/detail/context";
import { TypeBadgeLink } from "@/features/pokedex/type-badge";

type Change = ReturnType<typeof usePokemonDetail>["pokemon"]["history"][number];
type Abilities = NonNullable<Change["abilities"]>["from"];

/**
 * Types, statistiques et talents qui ont changé d'une génération à l'autre. Sans
 * changement, la section n'existe pas : la plupart des Pokémon n'ont jamais bougé.
 */
export function HistorySection() {
  const { pokemon, gen } = usePokemonDetail();
  if (!pokemon.history.length) return null;

  return (
    <Section id="historique">
      <SectionHeader>
        <SectionTitle>Ce qui a changé</SectionTitle>
        <SectionDescription>
          Différences de types, de statistiques et de talents d’une génération à la suivante.
        </SectionDescription>
      </SectionHeader>
      <SectionContent>
        <ol className="flex flex-col">
          {pokemon.history.map((change) => (
            <li
              key={change.generationId}
              className="grid gap-x-6 gap-y-2 border-b border-dashed py-3 first:pt-0 last:border-b-0 last:pb-0 @lg:grid-cols-[8rem_minmax(0,1fr)]"
            >
              <div>
                <Badge
                  variant={change.generationId === gen ? "secondary" : "outline"}
                  render={
                    <Link
                      to="/pokedex/$pokemonId"
                      params={{ pokemonId: pokemon.identifier }}
                      search={(previous) => ({
                        ...previous,
                        gen: change.generationId,
                        jeu: undefined,
                      })}
                      resetScroll={false}
                    />
                  }
                >
                  Génération {change.generationId}
                </Badge>
              </div>
              <ul className="flex min-w-0 flex-col gap-2">
                {change.types ? (
                  <ChangeLine label="Types">
                    <Types types={change.types.from} />
                    <Arrow />
                    <Types types={change.types.to} />
                  </ChangeLine>
                ) : null}
                {change.stats.map((stat) => (
                  <ChangeLine
                    key={stat.identifier}
                    label={STAT_LABELS[stat.identifier] ?? stat.identifier}
                  >
                    <span className="font-mono tabular-nums">{stat.from}</span>
                    <Arrow />
                    <span className="font-mono font-semibold tabular-nums">{stat.to}</span>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      ({stat.to > stat.from ? "+" : "−"}
                      {Math.abs(stat.to - stat.from)})
                    </span>
                  </ChangeLine>
                ))}
                {change.abilities ? (
                  <ChangeLine label="Talents">
                    <AbilityNames abilities={change.abilities.from} gen={change.generationId} />
                    <Arrow />
                    <AbilityNames abilities={change.abilities.to} gen={change.generationId} />
                  </ChangeLine>
                ) : null}
              </ul>
            </li>
          ))}
        </ol>
      </SectionContent>
    </Section>
  );
}

function ChangeLine({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="w-32 shrink-0 label-mono text-muted-foreground">{label}</span>
      {children}
    </li>
  );
}

function Arrow() {
  return (
    <>
      <ArrowRightIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="sr-only">devient</span>
    </>
  );
}

function Types({ types }: { types: { identifier: string; name: string }[] }) {
  return (
    <span className="flex gap-1">
      {types.map((type) => (
        <TypeBadgeLink key={type.identifier} identifier={type.identifier} label={type.name} />
      ))}
    </span>
  );
}

function AbilityNames({ abilities, gen }: { abilities: Abilities; gen: number }) {
  if (!abilities.length) return <span className="text-muted-foreground">aucun</span>;
  return (
    <span>
      {abilities.map((ability, index) => (
        <span key={ability.identifier}>
          {index ? ", " : null}
          <Link
            to="/encyclopedie/talents/$talentId"
            params={{ talentId: ability.identifier }}
            search={{ gen }}
            className="underline-offset-4 hover:underline"
          >
            {ability.name}
          </Link>
          {ability.isHidden ? <span className="text-muted-foreground"> (caché)</span> : null}
        </span>
      ))}
    </span>
  );
}
