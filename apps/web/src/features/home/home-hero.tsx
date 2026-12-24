import { Button } from "@pokedata/ui/components/button";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ShuffleIcon } from "lucide-react";
import { useState } from "react";

import { EntryHero } from "@/components/entry-hero";
import { PageHeader, PageTitle } from "@/components/page-header";
import { catalogFeaturedOptions } from "@/features/encyclopedia/queries";
import { HomeSearch } from "@/features/home/home-search";
import { PokemonArtwork } from "@/features/pokedex/pokemon-artwork";
import { TypeBadge } from "@/features/pokedex/type-badge";

/** En-tête de l'accueil : la recherche, dans l'habitat du Pokémon du jour. */
export function HomeHero({ generationId }: { generationId: number }) {
  const [selection, setSelection] = useState({ generationId, offset: 0 });
  const offset = selection.generationId === generationId ? selection.offset : 0;
  const { data: pokemon, isFetching } = useQuery({
    ...catalogFeaturedOptions({ locale: "fr", generationId, offset }),
    placeholderData: keepPreviousData,
  });

  return (
    <EntryHero
      type={pokemon?.types[0]?.identifier}
      artwork={
        pokemon ? (
          <PokemonArtwork
            key={pokemon.id}
            pokemonId={pokemon.id}
            surface="none"
            className="size-36 @3xl:size-72 @5xl:size-80"
          />
        ) : null
      }
      settings={
        pokemon ? (
          <div className="flex items-center gap-1 rounded-full bg-card py-1 pr-1 pl-2 elevated">
            <Link
              to="/pokedex/$pokemonId"
              params={{ pokemonId: pokemon.identifier }}
              search={{ gen: generationId }}
              className="flex min-w-0 items-center gap-2 rounded-full px-1.5 py-1 text-sm font-semibold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring [&_img]:size-5"
            >
              <span className="flex gap-0.5">
                {pokemon.types.map((entry) => (
                  <TypeBadge key={entry.slot} identifier={entry.identifier} label={entry.name} />
                ))}
              </span>
              <span className="sr-only">{offset === 0 ? "Pokémon du jour : " : "À la une : "}</span>
              {pokemon.name}
            </Link>
            <Button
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
        ) : null
      }
    >
      <div className="flex flex-col gap-5">
        <PageHeader>
          <PageTitle>Quel Pokémon cherchez-vous ?</PageTitle>
          <p className="text-muted-foreground">
            Fiches, faiblesses, attaques et lieux de capture, pour chaque jeu de la série.
          </p>
        </PageHeader>
        <HomeSearch />
      </div>
    </EntryHero>
  );
}
