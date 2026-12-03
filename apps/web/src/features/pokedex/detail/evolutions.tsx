import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@pokedata/ui/components/item";
import { Link } from "@tanstack/react-router";
import { Fragment } from "react";

import { Section, SectionContent, SectionHeader, SectionTitle } from "@/components/section";
import {
  capitalize,
  evolutionConditionParts,
  formatEvolutionCondition,
  formatForm,
  formatVarietyName,
} from "@/features/pokedex/detail-format";
import { ItemSprite } from "@/features/encyclopedia/item-sprite";
import { usePokemonDetail, type PokemonDetail } from "@/features/pokedex/detail/context";
import { EvolutionTree } from "@/features/pokedex/evolution-tree";
import { PokemonLinkCard } from "@/features/pokedex/pokemon-link-card";
import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";

/**
 * Conditions du jeu choisi : celles de ses propres lignes, plus celles héritées des
 * générations précédentes. Sans ligne propre au jeu (données absentes), on garde tout.
 */
function conditionsForGame(
  conditions: PokemonDetail["evolutionFamily"][number]["conditions"],
  gen: number,
  game: number | null,
) {
  if (game === null) return conditions;
  const own = conditions.filter(
    (entry) => entry.versionGroupId === game || entry.generationId < gen,
  );
  return own.length ? own : conditions;
}

function evolutionStages(pokemon: PokemonDetail, gen: number, game: number | null) {
  return pokemon.evolutionFamily.map((stage) => ({
    speciesId: stage.speciesId,
    pokemonId: stage.pokemonId,
    identifier: stage.identifier,
    name: formatVarietyName(stage.name, stage.formSuffix),
    evolvesFromSpeciesId: stage.evolvesFromSpeciesId,
    // Plusieurs lignes du catalogue donnent parfois le même texte (lieu ou capacité non détaillés).
    condition: stage.conditions.length
      ? [
          ...new Map(
            conditionsForGame(stage.conditions, gen, game).map((entry) => [
              formatEvolutionCondition(entry),
              entry,
            ]),
          ),
        ].map(([key, entry], index) => (
          <Fragment key={key}>
            {index > 0 ? " ou " : null}
            <EvolutionConditionLabel condition={entry} gen={gen} />
          </Fragment>
        ))
      : null,
  }));
}

function EvolutionConditionLabel({
  condition,
  gen,
}: {
  condition: Parameters<typeof formatEvolutionCondition>[0];
  gen: number;
}) {
  const parts = evolutionConditionParts(
    condition,
    (prefix, name, identifier) =>
      identifier ? (
        <>
          {prefix}{" "}
          <Link
            to="/encyclopedie/objets/$objetId"
            params={{ objetId: identifier }}
            search={{ gen }}
            className="inline-flex items-center gap-1 align-middle underline underline-offset-4"
          >
            <ItemSprite identifier={identifier} />
            {name}
          </Link>
        </>
      ) : (
        `${prefix} ${name}`
      ),
    (value) => (
      <>
        Niveau <strong className="font-semibold text-foreground">{value}</strong>
      </>
    ),
  );

  if (!parts.length) return "Condition non renseignée";
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? " · " : null}
      {part}
    </Fragment>
  ));
}

export function EvolutionSection() {
  const { pokemon, gen, game } = usePokemonDetail();

  return (
    <Section id="evolutions">
      <SectionHeader>
        <SectionTitle>Lignée et formes</SectionTitle>
      </SectionHeader>
      <SectionContent>
        <div className="flex flex-col gap-6">
          <EvolutionTree
            stages={evolutionStages(pokemon, gen, game)}
            currentPokemonId={pokemon.id}
            gen={gen}
          />
          <OtherForms />
        </div>
      </SectionContent>
    </Section>
  );
}

/**
 * Sous la lignée : variétés absentes de l'arbre (Méga-évolutions, formes
 * régionales…) et formes de l'espèce consultée.
 */
function OtherForms() {
  const { pokemon, gen } = usePokemonDetail();
  const familyPokemonIds = new Set(pokemon.evolutionFamily.map((stage) => stage.pokemonId));
  const formOf = (identifier: string) =>
    identifier.startsWith(`${pokemon.speciesIdentifier}-`)
      ? identifier.slice(pokemon.speciesIdentifier.length + 1)
      : "";
  const varieties = pokemon.varieties.filter((entry) => !familyPokemonIds.has(entry.id));
  const forms = pokemon.forms.filter((form) => !form.isDefault);

  if (!varieties.length && !forms.length) return null;

  return (
    <div id="formes" className="flex flex-col gap-3 border-t border-dashed pt-4">
      <h3 className="label-mono text-center text-muted-foreground">
        Autres formes de {pokemon.name}
      </h3>
      <ul className="flex flex-wrap justify-center gap-3">
        {varieties.map((entry) => (
          <li key={entry.id} className="w-full @lg:w-72">
            <PokemonLinkCard
              pokemonId={entry.id}
              identifier={entry.identifier}
              dexNumber={pokemon.speciesId}
              name={formatVarietyName(
                pokemon.name,
                entry.isDefault ? "" : formOf(entry.identifier),
              )}
              gen={gen}
            >
              <ItemDescription>
                {entry.isDefault ? "Variété principale" : `Variété de ${pokemon.name}`}
              </ItemDescription>
            </PokemonLinkCard>
          </li>
        ))}
        {forms.map((form) => (
          <li key={`form-${form.id}`} className="w-full @lg:w-72">
            <Item variant="outline" className="h-full flex-nowrap">
              <ItemMedia>
                <PokemonSprite pokemonId={pokemon.id} formIdentifier={form.formIdentifier} />
              </ItemMedia>
              <ItemContent className="min-w-0">
                <ItemDescription>Forme de {pokemon.name}</ItemDescription>
                <ItemTitle>
                  {capitalize(formatForm(form.formIdentifier || form.identifier))}
                </ItemTitle>
                <ItemDescription>{formDescription(form)}</ItemDescription>
              </ItemContent>
            </Item>
          </li>
        ))}
      </ul>
    </div>
  );
}

function formDescription(form: PokemonDetail["forms"][number]) {
  return [
    form.isDefault && form.formIdentifier ? `Forme ${formatForm(form.formIdentifier)}` : null,
    form.isMega ? "Méga-Évolution" : null,
    form.isBattleOnly ? "En combat uniquement" : null,
    form.introducedIn !== null ? `Depuis la génération ${form.introducedIn}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
