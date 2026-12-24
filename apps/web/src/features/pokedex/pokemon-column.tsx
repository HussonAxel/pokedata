import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState, useSearch } from "@tanstack/react-router";
import { CircleCheckIcon, SearchIcon } from "lucide-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { InputGroup, InputGroupAddon, InputGroupInput } from "@pokedata/ui/components/input-group";
import {
  ColumnGrid,
  GRID_GAP,
  useCenteredSelection,
  useGridLanes,
  useListMemory,
  type ItemWidth,
} from "@/components/column-grid";
import {
  Column,
  ColumnBody,
  ColumnEmpty,
  ColumnItem,
  type ListLayout,
} from "@/components/columns-panel";
import { useCollection } from "@/features/collection/use-collection";
import { usePlayedGame } from "@/features/played-game/played-game";
import { PokemonFilters } from "@/features/pokedex/pokemon-filters";
import { pokedexIndexOptions, pokedexReferenceOptions } from "@/features/pokedex/queries";
import { LATEST_GENERATION, parseTypes, type PokedexSearch } from "@/features/pokedex/search";
import { illustrationUrl, preloadImage, spriteUrl } from "@/features/pokedex/sprites";
import { TypeBadge } from "@/features/pokedex/type-badge";
import { DexNumber, formatDexNumber } from "@/features/pokedex/dex-number";
import { matchesSearch, normalizeSearch, searchText } from "@/lib/text-search";

const LIST_PADDING = 8;
/**
 * Une vignette par Pokémon. Sur sa page, elle grandit avec l'écran (trois par ligne sur un
 * téléphone) ; à côté d'une fiche, elle se resserre.
 */
const TILES: Record<ListLayout, { width: ItemWidth; height: number }> = {
  page: { width: { min: 104, share: 0.13, max: 150 }, height: 156 },
  side: { width: 88, height: 112 },
};

/** Liste du Pokédex : les Pokémon, filtrables, qui ouvrent leur fiche. */
export function PokemonColumn({ layout }: { layout: ListLayout }) {
  const { q, type, gen = LATEST_GENERATION, suivi } = useSearch({ strict: false });
  // Lu dans l'URL et non dans les routes résolues : la ligne se sélectionne au clic,
  // sans attendre le chargement de la fiche.
  const pokemonId = useRouterState({
    select: (router) => router.location.pathname.match(/^\/pokedex\/([^/]+)/)?.[1],
  });
  const navigate = useNavigate();
  const scope = { locale: "fr" as const, generationId: gen };

  const { data: index } = useSuspenseQuery(pokedexIndexOptions(scope));
  const { data: reference } = useSuspenseQuery(pokedexReferenceOptions(scope));

  // La frappe reste fluide même si la liste rendue est longue : le filtrage
  // s'exécute sur une valeur différée, l'input ne bloque jamais.
  const deferredQuery = useDeferredValue(q ?? "");

  const types = useMemo(() => parseTypes(type), [type]);

  // Le suivi porte sur la partie en cours, ou sur le Pokédex national sans partie choisie.
  const played = usePlayedGame();
  const { caught, ready } = useCollection(played?.id ?? null);
  const tracking = ready ? suivi : undefined;

  const entries = useMemo(() => {
    const needle = normalizeSearch(deferredQuery);

    return index.entries.filter(
      (entry) =>
        types.every((identifier) => entry.types.includes(identifier)) &&
        (tracking === undefined || caught.has(entry.id) === (tracking === "captures")) &&
        (!needle ||
          matchesSearch(
            searchText(entry.name, entry.englishName, formatDexNumber(entry.dexNumber)),
            needle,
          )),
    );
  }, [index.entries, deferredQuery, types, tracking, caught]);

  // La liste compte 1 000+ entrées : seules les lignes visibles (et quelques-unes
  // de marge) existent dans le DOM, le reste n'est qu'une hauteur réservée.
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const tile = TILES[layout];
  const lanes = useGridLanes(viewport, tile.width);
  const virtualizer = useVirtualizer({
    count: entries.length,
    getScrollElement: () => viewport,
    estimateSize: () => tile.height,
    gap: GRID_GAP,
    lanes: lanes ?? 1,
    getItemKey: (index) => entries[index]?.id ?? index,
    paddingStart: LIST_PADDING,
    paddingEnd: LIST_PADDING,
    overscan: 8,
    // Côté serveur, aucune mesure n'existe : on rend de quoi remplir un écran, plusieurs
    // vignettes par ligne comprises.
    initialRect: { width: 0, height: 5600 },
  });

  // Un nouveau filtre repart du haut de la liste.
  const filters = `${deferredQuery}&${type ?? ""}&${suivi ?? ""}`;
  const shownFilters = useRef(filters);
  useEffect(() => {
    if (shownFilters.current === filters) return;
    shownFilters.current = filters;
    viewport?.scrollTo({ top: 0 });
  }, [filters, viewport]);
  useListMemory(viewport, lanes, layout === "page" ? `/pokedex?${gen}&${filters}` : null);

  const selectedIndex = entries.findIndex((entry) => entry.identifier === pokemonId);
  useCenteredSelection({
    virtualizer,
    viewport,
    selectedIndex,
    layout: `${gen}-${lanes}`,
  });

  const setFilters = (patch: Partial<PokedexSearch>, replace = true) =>
    navigate({
      to: ".",
      search: (previous: PokedexSearch) => ({ ...previous, ...patch }),
      replace,
      resetScroll: false,
    } as never);

  return (
    <Column layout={layout} className={layout === "page" ? "xl:flex-row xl:gap-3" : undefined}>
      <PokemonFilters
        layout={layout}
        reference={reference}
        type={type}
        gen={gen}
        suivi={suivi}
        resultCount={entries.length}
        onChange={setFilters}
      >
        <InputGroup>
          <InputGroupAddon align="inline-start">
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={q ?? ""}
            placeholder="Nom ou numéro"
            aria-label="Rechercher un Pokémon"
            onChange={(event) => setFilters({ q: event.target.value || undefined })}
          />
        </InputGroup>
      </PokemonFilters>

      {entries.length === 0 ? (
        <ColumnEmpty>Aucun Pokémon ne correspond à ces filtres.</ColumnEmpty>
      ) : (
        <ColumnBody viewportRef={setViewport}>
          <ColumnGrid
            virtualizer={virtualizer}
            lanes={lanes}
            count={entries.length}
            size="row-lg"
            gap={GRID_GAP}
            selectedIndex={selectedIndex}
            minItemWidth={tile.width}
            grid
            renderItem={(index) => {
              const entry = entries[index];
              if (!entry) return null;

              return (
                <ColumnItem
                  card
                  selected={pokemonId === entry.identifier}
                  title={entry.name}
                  size="tile"
                  data-type={entry.types[0]}
                  render={
                    <Link
                      to="/pokedex/$pokemonId"
                      params={{ pokemonId: entry.identifier }}
                      // Comparer deux Pokémon garde la partie lue (voir `PageSections`).
                      search={{ q, type, gen, suivi }}
                      resetScroll={false}
                      // La route précharge ses données au survol ; l'illustration de la fiche suit.
                      onMouseEnter={() => preloadImage(illustrationUrl(entry.id, "hero"))}
                      onFocus={() => preloadImage(illustrationUrl(entry.id, "hero"))}
                    />
                  }
                >
                  <PokemonTile entry={entry} caught={ready && caught.has(entry.id)} />
                </ColumnItem>
              );
            }}
          />
        </ColumnBody>
      )}
    </Column>
  );
}

/** Contenu d'une vignette : numéro, types, illustration et nom, sur la teinte du premier type. */
function PokemonTile({
  entry,
  caught,
}: {
  entry: { id: number; dexNumber: number; name: string; types: string[] };
  caught: boolean;
}) {
  return (
    <div className="flex size-full min-h-0 flex-col items-center gap-1 px-2 pt-1.5 pb-2 type-surface group-data-selected/item:bg-foreground">
      <div className="flex w-full items-center justify-between gap-1">
        <DexNumber
          value={entry.dexNumber}
          className="text-xs text-muted-foreground group-data-selected/item:text-background/70"
        />
        <span className="flex shrink-0 gap-0.5 group-data-[layout=side]/column:hidden [&_img]:size-4">
          {entry.types.map((identifier) => (
            <TypeBadge key={identifier} identifier={identifier} />
          ))}
        </span>
      </div>
      <ArtworkImage pokemonId={entry.id} />
      <span className="flex w-full min-w-0 items-center justify-center gap-1 text-xs font-semibold text-foreground group-data-selected/item:text-background sm:group-data-[layout=page]/column:text-sm">
        <span className="truncate">{entry.name}</span>
        {caught ? (
          <CircleCheckIcon
            aria-label="Capturé"
            className="size-4 shrink-0 text-success group-data-selected/item:text-background"
          />
        ) : null}
      </span>
    </div>
  );
}

/** Illustration officielle, avec repli sur le sprite de jeu. */
function ArtworkImage({ pokemonId }: { pokemonId: number }) {
  return (
    <img
      src={illustrationUrl(pokemonId)}
      alt=""
      width={80}
      height={80}
      loading="lazy"
      decoding="async"
      className="min-h-0 w-full flex-1 object-contain drop-shadow-sm"
      onError={(event) => {
        const fallback = spriteUrl(pokemonId);
        if (event.currentTarget.src !== fallback) {
          event.currentTarget.src = fallback;
          event.currentTarget.style.imageRendering = "pixelated";
        }
      }}
    />
  );
}
