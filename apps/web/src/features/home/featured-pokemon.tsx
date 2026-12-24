import { Button } from "@pokedata/ui/components/button";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, ShuffleIcon } from "lucide-react";
import { useState } from "react";

import { catalogFeaturedOptions } from "@/features/encyclopedia/queries";
import { DexNumber, formatDexNumber } from "@/features/pokedex/dex-number";
import { PokemonArtwork } from "@/features/pokedex/pokemon-artwork";
import { TypeBadgeLink } from "@/features/pokedex/type-badge";

/**
 * Pokémon à la une de l'accueil : espèce du jour adaptée à la génération active,
 * teintée de son type principal avec son numéro en filigrane.
 */
export function FeaturedPokemonCard({ generationId }: { generationId: number }) {
  const [selection, setSelection] = useState({ generationId, offset: 0 });
  const offset = selection.generationId === generationId ? selection.offset : 0;

  const { data: pokemon, isFetching } = useQuery({
    ...catalogFeaturedOptions({ locale: "fr", generationId, offset }),
    placeholderData: keepPreviousData,
  });

  if (!pokemon) return null;

  const primaryType = pokemon.types[0]?.identifier;

  return (
    <article
      aria-labelledby="pokemon-a-la-une-title"
      data-type={primaryType}
      className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border p-5 type-surface @lg:p-6"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 right-4 font-dot text-7xl leading-none font-black tracking-tight tabular-nums select-none type-watermark @lg:text-8xl"
      >
        {formatDexNumber(pokemon.dexNumber)}
      </span>

      <div className="relative flex items-center justify-between gap-2">
        <span className="label-mono text-muted-foreground">
          {offset === 0 ? "Pokémon du jour" : "À la une"}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Afficher un autre Pokémon"
          title="Afficher un autre Pokémon"
          data-cuelume-select=""
          disabled={isFetching}
          onClick={() => setSelection({ generationId, offset: offset + 1 })}
        >
          <ShuffleIcon />
        </Button>
      </div>

      <div className="relative flex items-center gap-4 @lg:gap-5">
        <PokemonArtwork
          key={pokemon.id}
          pokemonId={pokemon.id}
          surface="none"
          className="size-28 @lg:size-36"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <DexNumber
            value={pokemon.dexNumber}
            className="text-xs leading-none text-muted-foreground"
          />
          <h2
            id="pokemon-a-la-une-title"
            className="font-heading text-2xl leading-tight font-medium tracking-tight text-balance @lg:text-3xl"
          >
            <Link
              to="/pokedex/$pokemonId"
              params={{ pokemonId: pokemon.identifier }}
              search={{ gen: generationId }}
              className="underline-offset-4 hover:underline"
            >
              {pokemon.name}
            </Link>
          </h2>
          {pokemon.genus ? <p className="text-xs text-muted-foreground">{pokemon.genus}</p> : null}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {pokemon.types.map((entry) => (
              <TypeBadgeLink key={entry.slot} identifier={entry.identifier} label={entry.name} />
            ))}
          </div>
        </div>
      </div>

      {pokemon.description ? (
        <p className="relative line-clamp-2 text-sm/relaxed text-muted-foreground">
          {pokemon.description}
        </p>
      ) : null}

      <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-dashed pt-3">
        <div className="flex items-baseline gap-4">
          <span className="flex items-baseline gap-1.5">
            <span className="label-mono text-muted-foreground">Total</span>
            <span className="font-dot text-lg font-black tabular-nums">{pokemon.statTotal}</span>
          </span>
          <span className="label-mono text-muted-foreground">Gen {pokemon.introducedIn}</span>
        </div>
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={
            <Link
              to="/pokedex/$pokemonId"
              params={{ pokemonId: pokemon.identifier }}
              search={{ gen: generationId }}
            />
          }
        >
          Ouvrir la fiche
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </div>
    </article>
  );
}
