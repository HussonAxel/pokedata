import { Button } from "@pokedata/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useMatch } from "@tanstack/react-router";
import { play } from "cuelume";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import { PokemonSprite } from "@/features/pokedex/pokemon-sprite";
import { pokedexIndexOptions } from "@/features/pokedex/queries";
import type { PokemonSearch } from "@/features/pokedex/search";

const ROUTE = "/pokedex/$pokemonId/";

/**
 * Pokémon précédent et suivant dans l'ordre du Pokédex, filtres conservés.
 * Rendu dans la barre du shell, hors de la fiche : lit la route au lieu du contexte.
 */
// Type de retour explicite : `ITEMS_COLUMNS` l'importe, qui type à son tour l'arbre des routes.
export function PokemonPager(): ReactNode {
  const match = useMatch({ from: ROUTE, shouldThrow: false });
  return match ? (
    <PokemonPagerLinks identifier={match.params.pokemonId} search={match.search} />
  ) : null;
}

function PokemonPagerLinks({ identifier, search }: { identifier: string; search: PokemonSearch }) {
  const { data: index } = useSuspenseQuery(
    pokedexIndexOptions({ locale: "fr", generationId: search.gen }),
  );
  const position = index.entries.findIndex((entry) => entry.identifier === identifier);
  const previous = position > 0 ? index.entries[position - 1] : undefined;
  const next = position >= 0 ? index.entries[position + 1] : undefined;

  return (
    <nav
      aria-label="Pokémon précédent et suivant"
      className="flex min-w-0 items-center justify-end gap-1"
    >
      {previous ? (
        <Button
          variant="ghost"
          size="sm"
          className="min-w-0 shrink [&_img]:size-8"
          nativeButton={false}
          render={
            <Link
              from={ROUTE}
              to="/pokedex/$pokemonId"
              params={{ pokemonId: previous.identifier }}
              search={{ ...search, onglet: undefined }}
              // La partie lue est conservée (voir `PageSections`).
              resetScroll={false}
              onClick={() => play("navigate", { direction: "back", emphasis: "subtle" })}
            />
          }
        >
          <ChevronLeftIcon data-icon="inline-start" />
          <PokemonSprite pokemonId={previous.id} />
          <span className="truncate">{previous.name}</span>
        </Button>
      ) : null}
      {next ? (
        <Button
          variant="ghost"
          size="sm"
          className="min-w-0 shrink [&_img]:size-8"
          nativeButton={false}
          render={
            <Link
              from={ROUTE}
              to="/pokedex/$pokemonId"
              params={{ pokemonId: next.identifier }}
              search={{ ...search, onglet: undefined }}
              // La partie lue est conservée (voir `PageSections`).
              resetScroll={false}
              onClick={() => play("navigate", { direction: "forward", emphasis: "subtle" })}
            />
          }
        >
          <span className="truncate">{next.name}</span>
          <PokemonSprite pokemonId={next.id} />
          <ChevronRightIcon data-icon="inline-end" />
        </Button>
      ) : null}
    </nav>
  );
}
