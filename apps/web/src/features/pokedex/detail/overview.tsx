import { Badge } from "@pokedata/ui/components/badge";
import { Link } from "@tanstack/react-router";

import {
  Section,
  SectionContent,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { usePokemonDetail } from "@/features/pokedex/detail/context";
import { FIRST_ABILITY_GENERATION } from "@/features/pokedex/generation";
import { StatLines } from "@/features/pokedex/stat-lines";
import { GameVersionBadge } from "@/features/pokedex/game-version";
import { TypeRelations } from "@/features/pokedex/type-relations";

function GameVersions({ versionIds }: { versionIds: number[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {[...versionIds].reverse().map((id) => (
        <GameVersionBadge key={id} versionId={id} />
      ))}
    </div>
  );
}

/** La dernière version disponible sert d'introduction ; les variantes restent consultables. */
export function DescriptionSection() {
  const { pokemon } = usePokemonDetail();
  // Un même texte revient souvent d'un jeu à l'autre : on le garde une fois, avec ses versions.
  const byText = new Map<string, number[]>();
  for (const { versionId, flavorText } of [...pokemon.descriptions].sort(
    (a, b) => b.versionId - a.versionId,
  )) {
    const text = flavorText.replace(/\s+/g, " ").trim();
    if (text) byText.set(text, [...(byText.get(text) ?? []), versionId]);
  }
  const [description, ...others] = [...byText];

  return (
    <Section id="descriptions">
      <SectionHeader>
        <SectionTitle>Description du Pokédex</SectionTitle>
      </SectionHeader>
      <SectionContent>
        <div className="flex flex-col gap-4">
          {description ? (
            <>
              <div className="flex flex-col gap-2">
                <p className="text-lg/relaxed text-pretty">{description[0]}</p>
                <GameVersions versionIds={description[1]} />
              </div>
              {others.length ? (
                <details>
                  <summary className="cursor-pointer text-sm text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4">
                    Autres descriptions ({others.length})
                  </summary>
                  <ul className="mt-3 flex flex-col gap-3">
                    {others.map(([text, versionIds]) => (
                      <li key={text} className="flex flex-col gap-1.5 border-t pt-3">
                        {text}
                        <GameVersions versionIds={versionIds} />
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </>
          ) : (
            <SectionEmpty>Aucune description française pour cette espèce.</SectionEmpty>
          )}
        </div>
      </SectionContent>
    </Section>
  );
}

export function StatsSection() {
  const { pokemon, gen } = usePokemonDetail();

  return (
    <Section id="statistiques">
      <SectionHeader>
        <SectionTitle>Statistiques de base</SectionTitle>
      </SectionHeader>
      <SectionContent>
        <StatLines
          stats={pokemon.stats.map((line) => ({
            identifier: line.identifier,
            value: line.baseStat,
          }))}
          total={pokemon.statTotal}
          generation={gen}
        />
      </SectionContent>
    </Section>
  );
}

export function TypeRelationsSection() {
  const { pokemon, gen } = usePokemonDetail();

  return (
    <Section id="relations">
      <SectionHeader>
        <SectionTitle>Faiblesses et résistances</SectionTitle>
      </SectionHeader>
      <SectionContent>
        <TypeRelations defense={pokemon.matchups} offense={pokemon.offensiveMatchups} gen={gen} />
      </SectionContent>
    </Section>
  );
}

export function AbilitiesSection() {
  const { pokemon, gen } = usePokemonDetail();

  return (
    <Section id="talents">
      <SectionHeader>
        <SectionTitle>Talents</SectionTitle>
      </SectionHeader>
      <SectionContent>
        {pokemon.abilities.length ? (
          <ul className="-my-2 flex flex-col">
            {pokemon.abilities.map((ability) => (
              <li key={ability.id} className="border-b last:border-b-0">
                <Link
                  to="/encyclopedie/talents/$talentId"
                  params={{ talentId: ability.identifier }}
                  search={{ gen }}
                  className="group -mx-3 flex flex-col gap-0.5 rounded-xl px-3 py-2.5 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex items-center justify-between gap-2 font-semibold">
                    {ability.name}
                    {ability.isHidden ? <Badge variant="signal">Talent caché</Badge> : null}
                  </span>
                  {ability.description ? (
                    <span className="text-sm text-muted-foreground">{ability.description}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <SectionEmpty>
            {gen < FIRST_ABILITY_GENERATION
              ? `Les talents n’existent qu’à partir de la génération ${FIRST_ABILITY_GENERATION}.`
              : "Aucun talent renseigné."}
          </SectionEmpty>
        )}
      </SectionContent>
    </Section>
  );
}
