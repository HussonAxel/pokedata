import { Button } from "@pokedata/ui/components/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandLoading,
  CommandShortcut,
} from "@pokedata/ui/components/command";
import { Kbd } from "@pokedata/ui/components/kbd";
import { EntryImage } from "@/features/search/entry-image";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  BackpackIcon,
  ChevronRightIcon,
  CircleDotIcon,
  FileTextIcon,
  SearchIcon,
  SparklesIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type UIEvent,
} from "react";

import { sections, staticPages } from "@/features/navigation/pages";
import { matchEntries, type SearchResult } from "@/features/search/match-entries";
import {
  searchQueries,
  useSearchCatalog,
  type SearchCategory,
} from "@/features/search/use-global-search";
import { useSearchShortcut } from "@/features/search/use-search-shortcut";
import { matchesSearch, normalizeSearch, searchText } from "@/lib/text-search";

/** Résultats par catégorie à la racine : la sous-page de la catégorie montre la suite. */
const ROOT_RESULTS = 5;
/** Lot ajouté au défilement dans une sous-page de catégorie. */
const PAGE_RESULTS = 50;
/** Marge avant le bas de la liste pour charger le lot suivant sans à-coup. */
const LOAD_MORE_MARGIN = 240;

type Navigate = ReturnType<typeof useNavigate>;

type CategoryDefinition = {
  title: string;
  icon: LucideIcon;
  openEntry: (navigate: Navigate, identifier: string) => Promise<void>;
  openList: (navigate: Navigate, query: string | undefined) => Promise<void>;
};

const categories: Record<SearchCategory, CategoryDefinition> = {
  pokemon: {
    title: "Pokémon",
    icon: CircleDotIcon,
    openEntry: (navigate, pokemonId) =>
      navigate({ to: "/pokedex/$pokemonId", params: { pokemonId } }),
    openList: (navigate, q) => navigate({ to: "/pokedex", search: { q } }),
  },
  talents: {
    title: "Talents",
    icon: SparklesIcon,
    openEntry: (navigate, talentId) =>
      navigate({
        to: "/encyclopedie/talents/$talentId",
        params: { talentId },
      }),
    openList: (navigate, q) => navigate({ to: "/encyclopedie/talents", search: { q } }),
  },
  moves: {
    title: "Attaques",
    icon: ZapIcon,
    openEntry: (navigate, attaqueId) =>
      navigate({
        to: "/encyclopedie/attaques/$attaqueId",
        params: { attaqueId },
      }),
    openList: (navigate, q) => navigate({ to: "/encyclopedie/attaques", search: { q } }),
  },
  items: {
    title: "Objets",
    icon: BackpackIcon,
    openEntry: (navigate, objetId) =>
      navigate({ to: "/encyclopedie/objets/$objetId", params: { objetId } }),
    openList: (navigate, q) => navigate({ to: "/encyclopedie/objets", search: { q } }),
  },
};

const categoryOrder = Object.keys(categories) as SearchCategory[];

/** Un niveau de la palette : une catégorie du catalogue, ou les pages du site. */
type Level = SearchCategory | "pages";

const levelTitle = (level: Level) => (level === "pages" ? "Pages" : categories[level].title);

/**
 * Recherche globale en palette (`/`, `Ctrl`/`⌘` + `K`). La racine cherche partout ;
 * chaque catégorie s'ouvre en sous-niveau pour parcourir ou chercher plus loin.
 * `Retour arrière` sur un champ vide, ou `Échap`, remonte d'un niveau.
 */
export function SearchPalette() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<Level>();
  const [listElement, setListElement] = useState<HTMLDivElement | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const scopeKey = `${open}:${level ?? ""}:${normalizeSearch(query)}`;
  const [pagination, setPagination] = useState({ key: scopeKey, limit: PAGE_RESULTS });
  const pageLimit = pagination.key === scopeKey ? pagination.limit : PAGE_RESULTS;

  const loadMore = useCallback(() => {
    setPagination((current) => {
      const base = current.key === scopeKey ? current.limit : PAGE_RESULTS;
      return { key: scopeKey, limit: base + PAGE_RESULTS };
    });
  }, [scopeKey]);

  useEffect(() => {
    if (listElement) listElement.scrollTop = 0;
  }, [level, query, listElement]);

  const handleListScroll = (event: UIEvent<HTMLDivElement>) => {
    if (!level || level === "pages") return;
    const { scrollTop, clientHeight, scrollHeight } = event.currentTarget;
    if (scrollHeight - scrollTop - clientHeight <= LOAD_MORE_MARGIN) loadMore();
  };

  // Le catalogue n'est chargé qu'à la première intention d'ouvrir la palette.
  const prefetch = useCallback(() => {
    const [pokemon, talents, moves, items] = searchQueries();
    void queryClient.prefetchQuery(pokemon);
    void queryClient.prefetchQuery(talents);
    void queryClient.prefetchQuery(moves);
    void queryClient.prefetchQuery(items);
  }, [queryClient]);

  const show = useCallback(() => {
    prefetch();
    setQuery("");
    setLevel(undefined);
    setOpen(true);
  }, [prefetch]);

  useSearchShortcut(show);

  const enter = (next?: Level) => {
    setLevel(next);
    input.current?.focus();
  };
  const back = () => enter();

  return (
    <>
      {/* Sous `lg`, la barre du bas porte le même accès. */}
      <button
        type="button"
        aria-label="Rechercher (/)"
        className="hidden h-9 min-w-9 cursor-pointer items-center justify-center gap-2 rounded-lg px-2 text-sm text-muted-foreground transition-colors outline-none hover:bg-accent focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/60 lg:flex xl:w-48 xl:border xl:bg-muted xl:pl-3"
        onPointerEnter={prefetch}
        onFocus={prefetch}
        onClick={show}
      >
        <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left max-xl:hidden">Rechercher</span>
        <Kbd className="max-xl:hidden">/</Kbd>
      </button>
      <CommandDialog
        showCloseButton
        open={open}
        onOpenChange={(next, details) => {
          // Échap dans un sous-niveau remonte au lieu de fermer.
          if (!next && details.reason === "escape-key" && level !== undefined) {
            details.cancel();
            back();
            return;
          }
          setOpen(next);
        }}
        title="Recherche"
        description="Pokémon, talents, attaques, objets et pages du site."
      >
        <Command
          shouldFilter={false}
          loop
          onKeyDown={(event) => {
            if (event.key === "Backspace" && query === "" && level !== undefined) {
              event.preventDefault();
              back();
            }
          }}
        >
          <CommandInput
            ref={input}
            value={query}
            onValueChange={setQuery}
            placeholder={
              level ? `Chercher dans ${levelTitle(level)}…` : "Pikachu, Statik, Tonnerre, Restes…"
            }
          />
          <div
            role="group"
            aria-label="Catégorie de recherche"
            className="flex shrink-0 flex-wrap gap-1 border-b px-3 py-2"
            onKeyDown={(event) => {
              // Entrée sur une catégorie ne doit pas valider le résultat sélectionné par cmdk.
              if (event.key === "Enter") event.stopPropagation();
            }}
          >
            {([undefined, ...categoryOrder, "pages"] as const).map((option) => (
              <Button
                key={option ?? "all"}
                type="button"
                size="xs"
                variant={level === option ? "default" : "ghost"}
                aria-pressed={level === option}
                onClick={() => enter(option)}
              >
                {option ? levelTitle(option) : "Tout"}
              </Button>
            ))}
          </div>
          <CommandList ref={setListElement} onScroll={handleListScroll}>
            <PaletteResults
              level={level}
              query={query}
              limit={pageLimit}
              listElement={listElement}
              onLoadMore={loadMore}
              enter={enter}
              close={() => setOpen(false)}
            />
          </CommandList>
          <div
            aria-hidden="true"
            className="hidden shrink-0 items-center gap-1.5 border-t px-4 py-3 text-xs text-muted-foreground sm:flex"
          >
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> Parcourir
            <Kbd className="ml-3">Entrée</Kbd> Ouvrir
            <Kbd className="ml-auto">Échap</Kbd> {level ? "Retour" : "Fermer"}
          </div>
        </Command>
      </CommandDialog>
    </>
  );
}

type ResultsProps = {
  level: Level | undefined;
  query: string;
  limit: number;
  listElement: HTMLDivElement | null;
  onLoadMore: () => void;
  enter: (level: Level) => void;
  close: () => void;
};

function PaletteResults(props: ResultsProps) {
  const needle = normalizeSearch(props.query);

  // Ces niveaux se passent du catalogue : ils s'affichent sans attendre.
  if (props.level === undefined && needle.length < 2) return <RootMenu {...props} />;
  if (props.level === "pages") return <PageResults {...props} needle={needle} />;

  return (
    <Suspense fallback={<CommandLoading>Chargement du catalogue…</CommandLoading>}>
      {props.level === undefined ? (
        <GlobalResults {...props} needle={needle} />
      ) : (
        <CategoryResults {...props} category={props.level} needle={needle} />
      )}
    </Suspense>
  );
}

function RootMenu({ close }: ResultsProps) {
  const navigate = useNavigate();

  return (
    <CommandGroup heading="Sections">
      {sections.map((section) => (
        <CommandItem
          key={section.path}
          value={`section:${section.path}`}
          onSelect={() => {
            close();
            void navigate({ to: section.path });
          }}
        >
          <section.icon />
          {section.title}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

/** Racine avec une recherche : quelques résultats de chaque catégorie, et les pages. */
function GlobalResults({ needle, enter, close }: ResultsProps & { needle: string }) {
  const catalog = useSearchCatalog();
  const results = useMemo(
    () =>
      categoryOrder.map(
        (category) => [category, matchEntries(catalog[category], needle, ROOT_RESULTS)] as const,
      ),
    [catalog, needle],
  );

  return (
    <>
      <CommandEmpty>Rien ne correspond à cette recherche.</CommandEmpty>
      {results.map(([category, { total, results: entries }]) =>
        total === 0 ? null : (
          <CommandGroup key={category} heading={categories[category].title}>
            {entries.map((entry) => (
              <EntryItem key={entry.identifier} category={category} entry={entry} close={close} />
            ))}
            {total > entries.length ? (
              <LevelItem value={`more:${category}`} onSelect={() => enter(category)}>
                <ArrowRightIcon />
                Voir les {total} résultats
              </LevelItem>
            ) : null}
          </CommandGroup>
        ),
      )}
      <PageGroup needle={needle} limit={ROOT_RESULTS} close={close} />
    </>
  );
}

/** Une catégorie : parcours sans recherche, recherche plus large avec défilement infini. */
function CategoryResults({
  category,
  needle,
  query,
  limit,
  listElement,
  onLoadMore,
  close,
}: ResultsProps & { category: SearchCategory; needle: string }) {
  const navigate = useNavigate();
  const catalog = useSearchCatalog();
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  const { total, allResults } = useMemo(() => {
    if (!needle) {
      return { total: catalog[category].length, allResults: catalog[category] };
    }
    const matched = matchEntries(catalog[category], needle, catalog[category].length);
    return { total: matched.total, allResults: matched.results };
  }, [catalog, category, needle]);
  const results = useMemo(() => allResults.slice(0, limit), [allResults, limit]);
  const hasMore = results.length < total;
  const { title, openList } = categories[category];

  useEffect(() => {
    if (!hasMore || !listElement || !sentinel || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (observed) => {
        if (observed.some((entry) => entry.isIntersecting)) onLoadMore();
      },
      { root: listElement, rootMargin: `0px 0px ${LOAD_MORE_MARGIN}px 0px` },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, listElement, sentinel, onLoadMore]);

  return (
    <>
      <CommandEmpty>Aucun résultat dans {title}.</CommandEmpty>
      {total > 0 ? (
        <CommandGroup heading={`${title} (${total})`}>
          {results.map((entry) => (
            <EntryItem key={entry.identifier} category={category} entry={entry} close={close} />
          ))}
        </CommandGroup>
      ) : null}
      {hasMore ? (
        <>
          <div ref={setSentinel} aria-hidden="true" className="h-1 shrink-0" />
          <CommandGroup>
            <CommandItem
              value="open-list"
              onSelect={() => {
                close();
                void openList(navigate, query.trim() || undefined);
              }}
            >
              <ArrowRightIcon />
              Ouvrir la liste complète
              <CommandShortcut>{total}</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </>
      ) : null}
    </>
  );
}

function PageResults({ needle, close }: ResultsProps & { needle: string }) {
  return (
    <>
      <CommandEmpty>Aucune page ne correspond.</CommandEmpty>
      <PageGroup needle={needle} close={close} />
    </>
  );
}

function PageGroup({
  needle,
  limit,
  close,
}: {
  needle: string;
  limit?: number;
  close: () => void;
}) {
  const navigate = useNavigate();
  const found = staticPages
    .filter((page) => matchesSearch(searchText(page.title, page.section), needle))
    .slice(0, limit);
  if (found.length === 0) return null;

  return (
    <CommandGroup heading="Pages">
      {found.map((page) => (
        <CommandItem
          key={page.path}
          value={`page:${page.path}`}
          onSelect={() => {
            close();
            void navigate({ to: page.path });
          }}
        >
          <FileTextIcon />
          {page.title}
          <CommandShortcut>{page.section}</CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

function EntryItem({
  category,
  entry,
  close,
}: {
  category: SearchCategory;
  entry: SearchResult;
  close: () => void;
}) {
  const navigate = useNavigate();
  const { icon: Icon, openEntry } = categories[category];

  return (
    <CommandItem
      value={`${category}:${entry.identifier}`}
      onSelect={() => {
        close();
        void openEntry(navigate, entry.identifier);
      }}
    >
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center">
        {entry.image ? <EntryImage src={entry.image} category={category} /> : <Icon />}
      </span>
      {entry.name}
      {entry.detail ? <CommandShortcut>{entry.detail}</CommandShortcut> : null}
    </CommandItem>
  );
}

/** Ouvre un sous-niveau de la palette : le chevron l'annonce. */
function LevelItem({
  value,
  onSelect,
  children,
}: {
  value: string;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <CommandItem value={value} onSelect={onSelect}>
      {children}
      <CommandShortcut>
        <ChevronRightIcon />
      </CommandShortcut>
    </CommandItem>
  );
}
