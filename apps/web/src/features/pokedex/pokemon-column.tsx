import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState, useSearch } from "@tanstack/react-router";
import { SearchIcon } from "lucide-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useDeferredValue, useEffect, useMemo, useState } from "react";

import { cn } from "@pokedata/ui/lib/utils";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@pokedata/ui/components/input-group";
import { ItemContent, ItemDescription, ItemTitle } from "@pokedata/ui/components/item";
import { ColumnGrid, GRID_GAP, useGridLanes } from "@/components/column-grid";
import {
  Column,
  ColumnBody,
  ColumnEmpty,
  ColumnHeader,
  ColumnItem,
  LIST_COLUMN_WIDTH,
} from "@/components/columns-panel";
import { PokemonFilters } from "@/features/pokedex/pokemon-filters";
import { pokedexIndexOptions, pokedexReferenceOptions } from "@/features/pokedex/queries";
import { LATEST_GENERATION, parseTypes, type PokedexSearch } from "@/features/pokedex/search";
import { artworkUrl, preloadImage, spriteUrl } from "@/features/pokedex/sprites";
import { TypeBadge, typeTint } from "@/features/pokedex/type-badge";
import { DexNumber, formatDexNumber } from "@/features/pokedex/dex-number";
import { matchesSearch, normalizeSearch, searchText } from "@/lib/text-search";

const ROW_HEIGHT = 80;
const ROW_GAP = GRID_GAP;
const LIST_PADDING = 8;
/** Largeur minimale d'une carte quand la liste s'affiche en grille. */
const CARD_MIN_WIDTH = 260;
/** Fiche ouverte : la colonne resserrée garde une grille de vignettes (sprite et types). */
const TILE_MIN_WIDTH = 88;
const TILE_HEIGHT = 104;

/** Troisième colonne de la section Pokédex : les Pokémon, filtrables, qui ouvrent leur fiche. */
export function PokemonColumn({
  mobile,
  className,
  onSelect,
}: {
  mobile: boolean;
  className?: string;
  onSelect?: () => void;
}) {
  const { q, type, gen = LATEST_GENERATION, onglet } = useSearch({ strict: false });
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

  const entries = useMemo(() => {
    const needle = normalizeSearch(deferredQuery);

    return index.entries.filter(
      (entry) =>
        types.every((identifier) => entry.types.includes(identifier)) &&
        (!needle ||
          matchesSearch(
            searchText(entry.name, entry.englishName, formatDexNumber(entry.dexNumber)),
            needle,
          )),
    );
  }, [index.entries, deferredQuery, types]);

  // La liste compte 1 000+ entrées : seules les lignes visibles (et quelques-unes
  // de marge) existent dans le DOM, le reste n'est qu'une hauteur réservée.
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const compact = pokemonId !== undefined;
  const lanes = useGridLanes(viewport, compact ? TILE_MIN_WIDTH : CARD_MIN_WIDTH);
  const virtualizer = useVirtualizer({
    count: entries.length,
    getScrollElement: () => viewport,
    estimateSize: () => (compact ? TILE_HEIGHT : ROW_HEIGHT),
    gap: ROW_GAP,
    lanes,
    getItemKey: (index) => entries[index]?.id ?? index,
    paddingStart: LIST_PADDING,
    paddingEnd: LIST_PADDING,
    overscan: 8,
    // Côté serveur, aucune mesure n'existe : on rend de quoi remplir un écran.
    initialRect: { width: 0, height: 640 },
  });

  // Les hauteurs estimées ne sont pas recalculées d'elles-mêmes.
  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, compact]);

  // Un nouveau filtre repart du haut de la liste.
  useEffect(() => {
    viewport?.scrollTo({ top: 0 });
    // Seuls les filtres comptent ici, pas le viewport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferredQuery, type]);

  // Arrivé sur une fiche par son lien, on retrouve sa ligne. Les clics dans la
  // liste ne relancent pas ce centrage : seul le changement de génération le fait.
  useEffect(() => {
    if (!viewport || !pokemonId) return;
    const index = entries.findIndex((entry) => entry.identifier === pokemonId);
    if (index >= 0) virtualizer.scrollToIndex(index, { align: "center" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewport, gen]);

  const setFilters = (patch: Partial<PokedexSearch>, replace = true) =>
    navigate({
      to: ".",
      search: (previous: PokedexSearch) => ({ ...previous, ...patch }),
      replace,
      resetScroll: false,
    } as never);

  return (
    <Column
      id={onSelect ? undefined : "items-list"}
      mobile={mobile}
      data-slot="pokemon-column"
      className={cn(LIST_COLUMN_WIDTH, "xl:basis-96", className)}
    >
      <ColumnHeader className="flex-col items-stretch">
        <PokemonFilters
          reference={reference}
          type={type}
          gen={gen}
          resultCount={entries.length}
          onChange={setFilters}
        >
          <InputGroup className="min-w-0 flex-1">
            <InputGroupAddon align="inline-start">
              <SearchIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={q ?? ""}
              placeholder="Rechercher un nom ou un numéro"
              aria-label="Rechercher un Pokémon"
              onChange={(event) => setFilters({ q: event.target.value || undefined })}
            />
          </InputGroup>
        </PokemonFilters>
      </ColumnHeader>

      {entries.length === 0 ? (
        <ColumnEmpty>Aucun Pokémon ne correspond à ces filtres.</ColumnEmpty>
      ) : (
        <ColumnBody viewportRef={setViewport}>
          <ColumnGrid
            virtualizer={virtualizer}
            lanes={lanes}
            count={entries.length}
            size="row-xl"
            gap={ROW_GAP}
            selectedIndex={entries.findIndex((entry) => entry.identifier === pokemonId)}
            grid={compact || lanes > 1}
            renderItem={(index) => {
              const entry = entries[index];
              if (!entry) return null;

              const link = (
                <Link
                  to="/pokedex/$pokemonId"
                  params={{ pokemonId: entry.identifier }}
                  onClick={onSelect}
                  // Comparer deux Pokémon garde le même onglet ouvert.
                  search={{ q, type, gen, onglet }}
                  resetScroll={false}
                  // La route précharge ses données au survol ; l'illustration de la fiche suit.
                  onMouseEnter={() => preloadImage(artworkUrl(entry.id))}
                  onFocus={() => preloadImage(artworkUrl(entry.id))}
                />
              );

              if (compact) {
                return (
                  <ColumnItem
                    card
                    chevron={false}
                    selected={pokemonId === entry.identifier}
                    title={entry.name}
                    size="tile"
                    render={link}
                  >
                    <div
                      className={cn(
                        "flex size-full flex-col items-center justify-center gap-1 px-1.5 group-data-selected/item:bg-foreground group-data-selected/item:text-background",
                        typeTint(entry.types[0] ?? ""),
                      )}
                    >
                      <ArtworkImage pokemonId={entry.id} className="size-14" />
                      <span className="w-full truncate text-center text-xs font-medium text-foreground group-data-selected/item:text-background">
                        {entry.name}
                      </span>
                    </div>
                  </ColumnItem>
                );
              }

              return (
                <ColumnItem
                  size="row-xl"
                  selected={pokemonId === entry.identifier}
                  card={lanes > 1}
                  render={link}
                >
                  <PokemonArtwork entry={entry} />
                  <ItemContent className="min-w-0">
                    <ItemTitle className="w-full">{entry.name}</ItemTitle>
                    <ItemDescription>
                      <span className="flex items-center gap-3">
                        <DexNumber value={entry.dexNumber} className="shrink-0 text-sm" />
                        <span className="flex gap-1 [&_img]:size-4">
                          {entry.types.map((identifier) => (
                            <TypeBadge key={identifier} identifier={identifier} />
                          ))}
                        </span>
                      </span>
                    </ItemDescription>
                  </ItemContent>
                </ColumnItem>
              );
            }}
          />
        </ColumnBody>
      )}
    </Column>
  );
}

/** Illustration d'une entrée, teintée par son premier type ; repli sur le sprite de jeu. */
function PokemonArtwork({ entry }: { entry: { id: number; types: string[] } }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "grid size-16 shrink-0 place-items-center rounded-xl group-data-selected/item:bg-background/15",
        typeTint(entry.types[0] ?? ""),
      )}
    >
      <ArtworkImage pokemonId={entry.id} className="size-full p-1" />
    </div>
  );
}

/** Illustration officielle, avec repli sur le sprite de jeu. */
function ArtworkImage({ pokemonId, className }: { pokemonId: number; className?: string }) {
  return (
    <img
      src={artworkUrl(pokemonId)}
      alt=""
      width={64}
      height={64}
      decoding="async"
      className={cn("object-contain drop-shadow-sm", className)}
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
