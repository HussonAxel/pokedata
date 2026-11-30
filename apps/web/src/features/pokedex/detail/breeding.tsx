import type { CSSProperties } from "react";
import { Badge } from "@pokedata/ui/components/badge";
import { Link } from "@tanstack/react-router";

import { Fact, FactList } from "@/components/fact-list";
import {
  Section,
  SectionContent,
  SectionEmpty,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { STAT_LABELS, formatGender, formatNumber } from "@/features/pokedex/detail-format";
import { usePokemonDetail } from "@/features/pokedex/detail/context";

export function TrainingSection() {
  const { pokemon, gen } = usePokemonDetail();
  const effort = pokemon.stats.filter((line) => line.effort > 0);

  return (
    <Section id="entrainement">
      <SectionHeader>
        <SectionTitle>Capture et entraînement</SectionTitle>
      </SectionHeader>
      <SectionContent>
        <div className="flex flex-col gap-5">
          <FactList className="@lg:grid-cols-2">
            <Fact label="Taux de capture">{pokemon.captureRate} / 255</Fact>
            <Fact label="Expérience de base">{pokemon.baseExperience ?? "Non renseignée"}</Fact>
            <Fact label="Bonheur de base">{pokemon.baseHappiness ?? "Non renseigné"}</Fact>
            <Fact label="Points d’effort (EV) gagnés">
              {gen < 3
                ? "Système d’EV moderne absent de cette génération"
                : effort.length
                  ? effort
                      .map(
                        (line) =>
                          `${line.effort} ${STAT_LABELS[line.identifier] ?? line.identifier}`,
                      )
                      .join(" · ")
                  : "Aucun"}
            </Fact>
          </FactList>
        </div>
      </SectionContent>
    </Section>
  );
}

export function ReproductionSection() {
  const { pokemon, gen } = usePokemonDetail();

  return (
    <Section id="reproduction">
      <SectionHeader>
        <SectionTitle>Sexe et reproduction</SectionTitle>
      </SectionHeader>
      <SectionContent>
        {gen === 1 ? (
          <SectionEmpty>
            La reproduction et le sexe des Pokémon ne sont pas disponibles en première génération.
          </SectionEmpty>
        ) : (
          <FactList className="@lg:grid-cols-2">
            <Fact label="Répartition des sexes">
              <GenderBar rate={pokemon.genderRate} />
            </Fact>
            <Fact label="Cycles d’éclosion">{pokemon.hatchCounter ?? "Non renseignés"}</Fact>
            <Fact label="Différences visuelles selon le sexe">
              {pokemon.hasGenderDifferences
                ? "Oui, selon les jeux et les formes"
                : "Aucune répertoriée"}
            </Fact>
            <Fact label="Bébé Pokémon">{pokemon.isBaby ? "Oui" : "Non"}</Fact>
          </FactList>
        )}
      </SectionContent>
    </Section>
  );
}

export function EggGroupsSection() {
  const { pokemon, gen } = usePokemonDetail();

  return (
    <Section id="reproduction-groupes">
      <SectionHeader>
        <SectionTitle>Groupes d’œufs</SectionTitle>
      </SectionHeader>
      <SectionContent>
        {pokemon.eggGroups.length ? (
          <ul className="flex flex-wrap gap-2">
            {pokemon.eggGroups.map((group) => (
              <li key={group.id}>
                <Badge
                  variant="outline"
                  data-cuelume-navigate=""
                  render={
                    <Link
                      to="/encyclopedie/groupes-oeufs/$groupeId"
                      params={{ groupeId: group.identifier }}
                      search={{ gen }}
                    />
                  }
                >
                  {group.name}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <SectionEmpty>Aucun groupe d’œufs renseigné.</SectionEmpty>
        )}
      </SectionContent>
    </Section>
  );
}

/** Barre mâles / femelles ; `rate` en huitièmes de femelles, -1 pour asexué. */
function GenderBar({ rate }: { rate: number }) {
  if (rate === -1) return <>{formatGender(rate)}</>;
  const female = rate * 12.5;

  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="img"
        aria-label={formatGender(rate)}
        className="flex h-2 overflow-hidden rounded-full bg-muted"
        style={{ "--female": `${female}%` } as CSSProperties}
      >
        <div className="h-full flex-1 bg-male" />
        <div className="h-full w-(--female) bg-female" />
      </div>
      <div aria-hidden="true" className="flex justify-between text-xs text-muted-foreground">
        <span>♂ {formatNumber(100 - female)} %</span>
        <span>♀ {formatNumber(female)} %</span>
      </div>
    </div>
  );
}
