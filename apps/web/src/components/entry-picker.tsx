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
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";

import { matchesSearch, normalizeSearch, searchText } from "@/lib/text-search";

/** Résultats affichés : assez pour choisir, peu pour rester rapide. */
const MAX_RESULTS = 30;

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

  const results = useMemo(() => {
    const needle = normalizeSearch(deferred);
    const matches = needle
      ? entries.filter((entry) =>
          matchesSearch(searchText(entry.name, entry.englishName, describe?.(entry)), needle),
        )
      : entries;
    return matches.slice(0, MAX_RESULTS);
  }, [entries, deferred, describe]);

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
            <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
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
            </ul>
          ) : (
            <p className="text-muted-foreground">Aucun résultat pour cette recherche.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
