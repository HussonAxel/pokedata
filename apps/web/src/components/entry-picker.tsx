import { Button } from "@pokedata/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@pokedata/ui/components/dialog";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@pokedata/ui/components/input-group";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@pokedata/ui/components/item";
import { PlusIcon, SearchIcon } from "lucide-react";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type UIEvent,
} from "react";

import { matchesSearch, normalizeSearch, searchText } from "@/lib/text-search";

/** Nombre d'entrées ajoutées par lot au défilement dans la fenêtre. */
const PAGE_SIZE = 40;
/** Marge avant le bas de la liste pour charger le lot suivant sans à-coup. */
const LOAD_MORE_MARGIN = 240;

type PickerEntry = { id: number; name: string; englishName: string | null };

/** Choisir une entrée du catalogue dans une fenêtre, en cherchant son nom. */
export function EntryPicker<T extends PickerEntry>({
  entries,
  label,
  hint,
  onPick,
  renderMedia,
  describe,
  disabled,
}: {
  entries: T[];
  /** Action, sur le bouton et en titre de la fenêtre : « Ajouter une attaque ». */
  label: string;
  /** Ce qu'on peut chercher : « Recherchez par nom français ou anglais. » */
  hint: string;
  onPick: (entry: T) => void;
  renderMedia?: (entry: T) => ReactNode;
  /** Seconde ligne d'une entrée, que la recherche trouve aussi. */
  describe?: (entry: T) => string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const [listElement, setListElement] = useState<HTMLUListElement | null>(null);
  const [sentinel, setSentinel] = useState<HTMLLIElement | null>(null);

  const matches = useMemo(() => {
    const needle = normalizeSearch(deferred);
    return needle
      ? entries.filter((entry) =>
          matchesSearch(searchText(entry.name, entry.englishName, describe?.(entry)), needle),
        )
      : entries;
  }, [entries, deferred, describe]);

  const scopeKey = `${open}:${deferred}`;
  const [pagination, setPagination] = useState({ key: scopeKey, limit: PAGE_SIZE });
  const limit = pagination.key === scopeKey ? pagination.limit : PAGE_SIZE;
  const results = useMemo(() => matches.slice(0, limit), [matches, limit]);
  const hasMore = results.length < matches.length;

  const loadMore = useCallback(() => {
    setPagination((current) => {
      const base = current.key === scopeKey ? current.limit : PAGE_SIZE;
      const next = Math.min(base + PAGE_SIZE, matches.length);
      return current.key === scopeKey && current.limit === next
        ? current
        : { key: scopeKey, limit: next };
    });
  }, [scopeKey, matches.length]);

  useEffect(() => {
    if (listElement) listElement.scrollTop = 0;
  }, [deferred, listElement]);

  useEffect(() => {
    if (!hasMore || !listElement || !sentinel || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (observed) => {
        if (observed.some((entry) => entry.isIntersecting)) loadMore();
      },
      { root: listElement, rootMargin: `0px 0px ${LOAD_MORE_MARGIN}px 0px` },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, listElement, sentinel, loadMore]);

  const handleScroll = (event: UIEvent<HTMLUListElement>) => {
    if (!hasMore) return;
    const { scrollTop, clientHeight, scrollHeight } = event.currentTarget;
    if (scrollHeight - scrollTop - clientHeight <= LOAD_MORE_MARGIN) loadMore();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <DialogTrigger render={<Button variant="outline" disabled={disabled} />}>
        <PlusIcon data-icon="inline-start" />
        {label}
      </DialogTrigger>
      <DialogContent className="h-[80svh]">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>{hint}</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <InputGroup>
            <InputGroupAddon align="inline-start">
              <SearchIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              autoFocus
              value={query}
              placeholder="Rechercher"
              aria-label={label}
              onChange={(event) => setQuery(event.target.value)}
            />
          </InputGroup>
          {results.length ? (
            <ul
              ref={setListElement}
              onScroll={handleScroll}
              className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto"
            >
              {results.map((entry) => (
                <li key={entry.id}>
                  <Item
                    render={
                      <button
                        type="button"
                        data-cuelume-select=""
                        onClick={() => {
                          onPick(entry);
                          setOpen(false);
                          setQuery("");
                        }}
                      />
                    }
                  >
                    {renderMedia ? <ItemMedia>{renderMedia(entry)}</ItemMedia> : null}
                    <ItemContent>
                      <ItemTitle>{entry.name}</ItemTitle>
                      {describe ? <ItemDescription>{describe(entry)}</ItemDescription> : null}
                    </ItemContent>
                  </Item>
                </li>
              ))}
              {hasMore ? (
                <li ref={setSentinel} aria-hidden="true" className="h-1 shrink-0" />
              ) : null}
            </ul>
          ) : (
            <p className="text-muted-foreground">Aucun résultat pour cette recherche.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
