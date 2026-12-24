import { InputGroup, InputGroupAddon, InputGroupInput } from "@pokedata/ui/components/input-group";
import { ItemContent, ItemDescription, ItemTitle } from "@pokedata/ui/components/item";
import { cn } from "@pokedata/ui/lib/utils";
import { useNavigate, useRouterState, useSearch } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { SearchIcon } from "lucide-react";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import { ColumnGrid, GRID_GAP, useCenteredSelection, useGridLanes } from "@/components/column-grid";
import {
  Column,
  ColumnBody,
  ColumnEmpty,
  ColumnHeader,
  ColumnItem,
  LIST_COLUMN_WIDTH,
} from "@/components/columns-panel";
import { GenerationSelect } from "@/components/generation-select";
import { LATEST_GENERATION } from "@/features/pokedex/search";
import { matchesSearch, normalizeSearch, searchText } from "@/lib/text-search";

const ALL_GENERATIONS = Array.from({ length: LATEST_GENERATION }, (_, index) => index + 1);

const ROW_HEIGHT = 48;
/** En grille, les cartes laissent la place à deux lignes de détail. */
const CARD_HEIGHT = 80;
const LIST_PADDING = 8;
/** Largeur minimale d'une carte quand la liste s'affiche en grille. */
const CARD_MIN_WIDTH = 190;
/** Au-delà, les cartes s'élargissent plutôt que de se multiplier. */
const MAX_LANES = 5;

export type CatalogEntry = {
  identifier: string;
  name: string;
  /** Nom anglais, trouvé par la recherche sans être affiché. */
  englishName?: string | null;
  /** Autres mots que la recherche trouve : la région d'un lieu. */
  keywords?: string | null;
  /** Seconde ligne : catégorie, type, puissance… */
  meta?: ReactNode;
  /** Visuel en tête de ligne : icône de type, sprite d'objet. */
  media?: ReactNode;
};

/**
 * Troisième colonne d'une section de l'encyclopédie : une liste filtrable dont
 * chaque ligne ouvre une fiche. Comme la liste du Pokédex, la recherche vit dans
 * l'URL (`q`) et seules les lignes visibles existent dans le DOM.
 */
export function CatalogColumn({
  basePath,
  label,
  entries,
  renderLink,
  showGeneration = true,
  generations = ALL_GENERATIONS,
  mobile,
  className,
  onSelect,
}: {
  /** Préfixe des fiches (`/encyclopedie/talents`) : sert à repérer la ligne ouverte. */
  basePath: string;
  /** Nom de la liste au pluriel, en minuscules (« talents »). */
  label: string;
  entries: CatalogEntry[];
  /** Lien vers la fiche d'une ligne ; la ligne en garde le rendu. */
  renderLink: (entry: CatalogEntry, onSelect?: () => void) => ReactElement;
  /** Sélecteur de génération ; inutile pour une liste qui ne dépend pas du catalogue officiel. */
  showGeneration?: boolean;
  /** Générations proposées ; toutes par défaut. */
  generations?: number[];
  mobile: boolean;
  className?: string;
  onSelect?: () => void;
}) {
  const { q, gen = LATEST_GENERATION } = useSearch({ strict: false });
  const navigate = useNavigate();
  const selectedIdentifier = useRouterState({
    select: (router) =>
      router.location.pathname.startsWith(`${basePath}/`)
        ? decodeURIComponent(
            router.location.pathname.slice(basePath.length + 1).split("/")[0] ?? "",
          )
        : undefined,
  });

  const deferredQuery = useDeferredValue(q ?? "");
  const filtered = useMemo(() => {
    const needle = normalizeSearch(deferredQuery);
    if (!needle) return entries;
    return entries.filter((entry) =>
      matchesSearch(searchText(entry.name, entry.englishName, entry.keywords), needle),
    );
  }, [entries, deferredQuery]);

  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const lanes = useGridLanes(viewport, CARD_MIN_WIDTH, MAX_LANES) ?? 1;
  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => viewport,
    estimateSize: () => (lanes > 1 ? CARD_HEIGHT : ROW_HEIGHT),
    // En liste, les lignes se touchent ; en grille, les cartes s'espacent.
    gap: lanes > 1 ? GRID_GAP : 0,
    lanes,
    getItemKey: (index) => filtered[index]?.identifier ?? index,
    paddingStart: LIST_PADDING,
    paddingEnd: LIST_PADDING,
    overscan: 10,
    // Côté serveur, aucune mesure n'existe : on rend de quoi remplir un écran.
    initialRect: { width: 0, height: 640 },
  });

  // Une nouvelle recherche repart du haut de la liste.
  useEffect(() => {
    viewport?.scrollTo({ top: 0 });
    // Seule la recherche compte ici, pas le viewport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferredQuery]);

  const selectedIndex = filtered.findIndex((entry) => entry.identifier === selectedIdentifier);
  useCenteredSelection({ virtualizer, viewport, selectedIndex, layout: `${lanes}` });

  const setQuery = (value: string) =>
    navigate({
      to: ".",
      search: (previous) => ({ ...previous, q: value || undefined }),
      replace: true,
      resetScroll: false,
    });

  return (
    <Column
      id={onSelect ? undefined : "items-list"}
      mobile={mobile}
      className={cn(LIST_COLUMN_WIDTH, className)}
    >
      <ColumnHeader>
        <InputGroup className="min-w-0 flex-1">
          <InputGroupAddon align="inline-start">
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={q ?? ""}
            placeholder="Rechercher un nom"
            aria-label={`Rechercher dans les ${label}`}
            onChange={(event) => void setQuery(event.target.value)}
          />
        </InputGroup>
        {/* Le compte n'est plus affiché, mais reste annoncé aux lecteurs d'écran. */}
        <p className="sr-only" aria-live="polite">
          {filtered.length} {label}
        </p>
        {showGeneration ? (
          <GenerationSelect
            label="Génération"
            hideLabel
            value={gen}
            generations={generations}
            onValueChange={(next) =>
              void navigate({
                to: ".",
                search: (previous) => ({ ...previous, gen: next }),
                resetScroll: false,
              })
            }
          />
        ) : null}
      </ColumnHeader>

      {filtered.length === 0 ? (
        <ColumnEmpty>Aucun résultat pour cette recherche.</ColumnEmpty>
      ) : (
        <ColumnBody viewportRef={setViewport}>
          <ColumnGrid
            virtualizer={virtualizer}
            lanes={lanes}
            count={filtered.length}
            size="row-lg"
            gap={0}
            selectedIndex={selectedIndex}
            renderItem={(index) => {
              const entry = filtered[index];
              if (!entry) return null;

              return (
                <ColumnItem
                  size={lanes > 1 ? "row-xl" : "row-lg"}
                  selected={entry.identifier === selectedIdentifier}
                  card={lanes > 1}
                  render={renderLink(entry, onSelect)}
                >
                  {/* Pas d'`ItemMedia` : il s'aligne sur le titre, l'icône doit rester centrée sur la ligne. */}
                  {entry.media ? (
                    <span className="flex shrink-0 items-center">{entry.media}</span>
                  ) : null}
                  <ItemContent className="min-w-0">
                    {/* Hauteur de ligne fixe : un nom trop long est coupé, jamais renvoyé à la ligne. */}
                    <ItemTitle className="w-full">
                      <span className="truncate" title={entry.name}>
                        {entry.name}
                      </span>
                    </ItemTitle>
                    {entry.meta ? <ItemDescription>{entry.meta}</ItemDescription> : null}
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
