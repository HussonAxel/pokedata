import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@pokedata/ui/components/input-group";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon, BookOpenIcon, SearchIcon, SlidersHorizontalIcon } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";

import { searchQueries } from "@/features/search/use-global-search";
import { openSearchPalette } from "@/features/search/use-search-shortcut";

/**
 * Barre de recherche centrale de l'accueil : envoie directement vers la recherche globale
 * (préchargée au focus), et ouvre la palette si le champ est vide.
 */
export function HomeSearch() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");

  const prefetch = useCallback(() => {
    const [pokemon, talents, moves, items] = searchQueries();
    void queryClient.prefetchQuery(pokemon);
    void queryClient.prefetchQuery(talents);
    void queryClient.prefetchQuery(moves);
    void queryClient.prefetchQuery(items);
  }, [queryClient]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      openSearchPalette();
      return;
    }
    void navigate({ to: "/recherche", search: { q: trimmed } });
  };

  return (
    <div className="flex w-full max-w-xl flex-col gap-2">
      <form action="/recherche" method="get" onSubmit={onSubmit} className="w-full">
        <InputGroup variant="search">
          <InputGroupAddon align="inline-start">
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            name="q"
            value={query}
            placeholder="Pokémon, attaque, talent, objet…"
            aria-label="Rechercher un Pokémon, un talent, une attaque ou un objet"
            onFocus={prefetch}
            onPointerEnter={prefetch}
            onChange={(event) => setQuery(event.target.value)}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton type="submit" variant="default" size="icon-lg" aria-label="Chercher">
              <ArrowRightIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>
      <div className="flex flex-wrap items-center gap-x-5 text-xs font-medium text-muted-foreground @lg/page:gap-x-7 @lg/page:text-sm">
        <Link
          to="/pokedex"
          className="flex min-h-10 items-center gap-2 rounded-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BookOpenIcon aria-hidden="true" className="size-4" />
          Pokédex national
        </Link>
        <Link
          to="/pokedex/recherche"
          className="flex min-h-10 items-center gap-2 rounded-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <SlidersHorizontalIcon aria-hidden="true" className="size-4" />
          Recherche avancée
        </Link>
      </div>
    </div>
  );
}
