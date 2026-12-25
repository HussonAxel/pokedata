import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@pokedata/ui/components/item";
import { Link } from "@tanstack/react-router";
import { Fragment } from "react";

import { SectionContent, SectionPanel } from "@/components/section";
import {
  evolutionConditionParts,
  formatEvolutionCondition,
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
  conditions: PokemonDetail["evolution"]["stages"][number]["conditions"],
  gen: number,
  game: number | null,
) {
  if (game === null) return conditions;
  const own = conditions.filter(
    (entry) => entry.versionGroupId === game || entry.generationId < gen,
  );
  return own.length ? own : conditions;
}

/** Évolutions au même niveau que rien d'autre que le jeu ne départage. */
const EXCLUSIVE_EVOLUTIONS: Record<string, string> = {
  solgaleo: "Soleil, Ultra-Soleil, Épée ou Écarlate",
  lunala: "Lune, Ultra-Lune, Bouclier ou Violet",
};

function evolutionStages(pokemon: PokemonDetail, gen: number, game: number | null) {
  return pokemon.evolution.stages.map((stage) => ({
    speciesId: stage.speciesId,
    pokemonId: stage.pokemonId,
    identifier: stage.identifier,
    name: stage.name,
    evolvesFromPokemonId: stage.evolvesFromPokemonId,
    // Plusieurs lignes du catalogue donnent parfois le même texte (lieu ou capacité non détaillés).
    condition: stage.conditions.length ? (
      <>
        {[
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
        ))}
        {EXCLUSIVE_EVOLUTIONS[stage.identifier]
          ? `, dans ${EXCLUSIVE_EVOLUTIONS[stage.identifier]}`
          : null}
      </>
    ) : null,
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
    <SectionPanel>
      <SectionContent>
        <div className="flex flex-col gap-6">
          <LineageNote />
          <EvolutionTree
            stages={evolutionStages(pokemon, gen, game)}
            currentPokemonId={pokemon.id}
            gen={gen}
          />
          <OtherForms />
        </div>
      </SectionContent>
    </SectionPanel>
  );
}

/** Forme sans lignée à elle : dit de quel Pokémon on montre les évolutions. */
function LineageNote() {
  const { pokemon, gen } = usePokemonDetail();
  const { base } = pokemon.evolution;
  if (!base) return null;

  return (
    <p className="text-center text-muted-foreground">
      {pokemon.isDefault ? `${pokemon.name} n’évolue pas. Seule une autre forme évolue : ` : null}
      {pokemon.isDefault ? null : "Lignée de "}
      <Link
        to="/pokedex/$pokemonId"
        params={{ pokemonId: base.identifier }}
        search={{ gen }}
        className="font-medium text-foreground underline underline-offset-4"
      >
        {base.name}
      </Link>
      .
    </p>
  );
}

/**
 * Sous la lignée : variétés absentes de l'arbre (Méga-évolutions, formes
 * régionales…) et formes de l'espèce consultée.
 */
function OtherForms() {
  const { pokemon, gen } = usePokemonDetail();
  const familyPokemonIds = new Set([
    pokemon.id,
    ...pokemon.evolution.stages.map((stage) => stage.pokemonId),
  ]);
  const varieties = pokemon.varieties.filter((entry) => !familyPokemonIds.has(entry.id));
  const forms = pokemon.forms.filter((form) => !form.isDefault);

  if (!varieties.length && !forms.length) return null;

  return (
    <div id="formes" className="flex flex-col gap-3 border-t pt-4">
      <h3 className="caption text-center text-muted-foreground">
        Autres formes de {pokemon.speciesName}
      </h3>
      <ul className="flex flex-wrap justify-center gap-3">
        {varieties.map((entry) => (
          <li key={entry.id} className="w-full @lg:w-72">
            <PokemonLinkCard
              pokemonId={entry.id}
              identifier={entry.identifier}
              dexNumber={pokemon.speciesId}
              name={entry.name}
              gen={gen}
            >
              <ItemDescription>
                {entry.isDefault ? "Variété principale" : `Variété de ${pokemon.speciesName}`}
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
                  {form.name ?? (form.formIdentifier || form.identifier).replaceAll("-", " ")}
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
    form.isMega ? "Méga-Évolution" : null,
    form.isBattleOnly ? "En combat uniquement" : null,
    form.introducedIn !== null ? `Depuis la génération ${form.introducedIn}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
