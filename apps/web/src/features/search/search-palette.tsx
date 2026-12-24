import { Badge } from "@pokedata/ui/components/badge";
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
import { cn } from "@pokedata/ui/lib/utils";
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
import { Suspense, useCallback, useMemo, useState, type ReactNode } from "react";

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
/** Résultats d'une sous-page ; au-delà, la liste dédiée prend le relais. */
const PAGE_RESULTS = 50;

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
  const [stack, setStack] = useState<Level[]>([]);
  const level = stack.at(-1);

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
    setStack([]);
    setOpen(true);
  }, [prefetch]);

  useSearchShortcut(show);

  const enter = (next: Level) => setStack((current) => [...current, next]);
  const back = () => setStack((current) => current.slice(0, -1));

  return (
    <>
      {/* Un champ, pas une icône : c'est la première chose qu'on cherche. Sous `lg`, la barre du
          bas porte le même accès. */}
      <button
        type="button"
        aria-label="Rechercher (/)"
        className="hidden h-10 w-52 min-w-0 cursor-pointer items-center gap-2 rounded-full border border-input bg-card pr-2 pl-3.5 text-sm text-muted-foreground transition-colors outline-none hover:bg-accent focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/60 lg:flex xl:w-72"
        onPointerEnter={prefetch}
        onFocus={prefetch}
        onClick={show}
      >
        <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left">Pokémon, attaque, objet…</span>
        <Kbd>/</Kbd>
      </button>
      <CommandDialog
        open={open}
        onOpenChange={(next, details) => {
          // Échap dans un sous-niveau remonte au lieu de fermer.
          if (!next && details.reason === "escape-key" && stack.length > 0) {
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
            if (event.key === "Backspace" && query === "" && stack.length > 0) {
              event.preventDefault();
              back();
            }
          }}
        >
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={
              level ? `Chercher dans ${levelTitle(level)}…` : "Pikachu, Statik, Tonnerre, Restes…"
            }
          >
            {stack.map((entry) => (
              <Badge key={entry} variant="outline">
                {levelTitle(entry)}
              </Badge>
            ))}
          </CommandInput>
          <CommandList>
            <PaletteResults
              level={level}
              query={query}
              enter={enter}
              close={() => setOpen(false)}
            />
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}

type ResultsProps = {
  level: Level | undefined;
  query: string;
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

function RootMenu({ enter, close }: ResultsProps) {
  const navigate = useNavigate();

  return (
    <>
      <CommandGroup heading="Parcourir">
        {categoryOrder.map((category) => {
          const { title, icon: Icon } = categories[category];
          return (
            <LevelItem key={category} value={`level:${category}`} onSelect={() => enter(category)}>
              <Icon />
              {title}
            </LevelItem>
          );
        })}
        <LevelItem value="level:pages" onSelect={() => enter("pages")}>
          <FileTextIcon />
          Pages du site
        </LevelItem>
      </CommandGroup>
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
    </>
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

/** Une catégorie : parcours sans recherche, recherche plus large avec. */
function CategoryResults({
  category,
  needle,
  query,
  close,
}: ResultsProps & { category: SearchCategory; needle: string }) {
  const navigate = useNavigate();
  const catalog = useSearchCatalog();
  const { total, results } = useMemo(
    () =>
      needle
        ? matchEntries(catalog[category], needle, PAGE_RESULTS)
        : {
            total: catalog[category].length,
            results: catalog[category].slice(0, PAGE_RESULTS),
          },
    [catalog, category, needle],
  );
  const { title, openList } = categories[category];

  return (
    <>
      <CommandEmpty>Aucun résultat dans {title}.</CommandEmpty>
      {total > 0 ? (
        <CommandGroup heading={`${title} ( ${total} )`}>
          {results.map((entry) => (
            <EntryItem key={entry.identifier} category={category} entry={entry} close={close} />
          ))}
        </CommandGroup>
      ) : null}
      {total > results.length ? (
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

/** Taille du visuel selon sa source : les sprites de Pokémon ont de larges marges. */
const imageClasses: Partial<Record<SearchCategory, string>> = {
  pokemon: "size-10 -my-2 -mx-1",
  moves: "size-5",
};

function EntryImage({ src, category }: { src: string; category: SearchCategory }) {
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      className={cn("size-7 object-contain [image-rendering:pixelated]", imageClasses[category])}
      onError={(event) => {
        event.currentTarget.style.visibility = "hidden";
      }}
    />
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
