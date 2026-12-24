import { Button } from "@pokedata/ui/components/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@pokedata/ui/components/input-group";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon, SearchIcon } from "lucide-react";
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
    <div className="flex w-full max-w-xl flex-col gap-3">
      <form action="/recherche" method="get" onSubmit={onSubmit} className="w-full">
        <InputGroup className="h-12">
          <InputGroupAddon align="inline-start">
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            name="q"
            value={query}
            placeholder="Pikachu, Statik, Tonnerre, Restes…"
            aria-label="Rechercher un Pokémon, un talent, une attaque ou un objet"
            onFocus={prefetch}
            onPointerEnter={prefetch}
            onChange={(event) => setQuery(event.target.value)}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton type="submit" variant="default" size="sm">
              Chercher
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button size="lg" nativeButton={false} render={<Link to="/pokedex" />}>
          Ouvrir le Pokédex
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
        <Button
          size="lg"
          variant="outline"
          nativeButton={false}
          render={<Link to="/pokedex/recherche" />}
        >
          Recherche avancée
        </Button>
      </div>
      <p className="label-mono text-muted-foreground">
        Raccourci : / ou Ctrl+K ouvre la palette partout
      </p>
    </div>
  );
}
