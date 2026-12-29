import { Button } from "@pokedata/ui/components/button";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, ShuffleIcon } from "lucide-react";
import { useState } from "react";

import { catalogFeaturedOptions } from "@/features/encyclopedia/queries";
import { DexNumber } from "@/features/pokedex/dex-number";
import { PokemonArtwork } from "@/features/pokedex/pokemon-artwork";
import { TypeBadge } from "@/features/pokedex/type-badge";

/** Le parent remonte la sélection quand le jeu change de génération. */
export function FeaturedPokemon({ generationId }: { generationId: number }) {
  const [offset, setOffset] = useState(0);
  const { data: pokemon, isFetching } = useQuery({
    ...catalogFeaturedOptions({ locale: "fr", generationId, offset }),
    placeholderData: keepPreviousData,
  });
  if (!pokemon) return null;

  return (
    <section
      aria-labelledby="featured-title"
      className="flex min-w-0 flex-col gap-1 rounded-2xl bg-muted px-5 pt-3 pb-4 @4xl/page:gap-4 @4xl/page:px-7 @4xl/page:pt-5 @4xl/page:pb-7"
    >
      <div className="flex h-9 items-center justify-between">
        <h2 id="featured-title" className="text-sm font-medium text-muted-foreground">
          {offset === 0 ? "Pokémon du jour" : "Au hasard"}
        </h2>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Afficher un autre Pokémon"
          title="Afficher un autre Pokémon"
          data-cuelume-select=""
          disabled={isFetching}
          onClick={() => setOffset((value) => value + 1)}
        >
          <ShuffleIcon />
        </Button>
      </div>
      <Link
        to="/pokedex/$pokemonId"
        params={{ pokemonId: pokemon.identifier }}
        search={{ gen: generationId }}
        className="group relative flex flex-1 items-center justify-between gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex min-w-0 flex-col items-start gap-2" aria-live="polite">
          <span className="text-sm text-muted-foreground">
            <span aria-hidden="true">N° </span>
            <DexNumber value={pokemon.dexNumber} />
          </span>
          <span className="text-2xl leading-tight wrap-anywhere display @5xl/page:text-3xl">
            {pokemon.name}
          </span>
          <span className="flex flex-wrap gap-3">
            {pokemon.types.map((entry) => (
              <span
                key={entry.slot}
                className="flex items-center gap-1.5 text-xs font-medium [&_img]:size-4"
              >
                <span aria-hidden="true">
                  <TypeBadge identifier={entry.identifier} label={entry.name} />
                </span>
                {entry.name}
              </span>
            ))}
          </span>
          <span className="mt-1 flex @4xl/page:mt-6 items-center gap-2 text-sm font-medium">
            Voir la fiche
            <ArrowRightIcon
              aria-hidden="true"
              className="size-4 transition-transform motion-safe:group-hover:translate-x-1"
            />
          </span>
        </div>
        <PokemonArtwork
          key={pokemon.id}
          pokemonId={pokemon.id}
          surface="none"
          className="aspect-square size-auto w-2/5 max-w-44 @2xl:size-auto @2xl:w-2/5 @4xl/page:max-w-64 @4xl/page:w-1/2"
        />
      </Link>
    </section>
  );
}
