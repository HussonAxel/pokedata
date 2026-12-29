import { Button } from "@pokedata/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@pokedata/ui/components/dialog";
import { ToggleGroup, ToggleGroupItem } from "@pokedata/ui/components/toggle-group";
import { SlidersHorizontalIcon, XIcon, CheckIcon } from "lucide-react";
import { cn } from "@pokedata/ui/lib/utils";
import type { ReactNode } from "react";

import { GenerationSelect } from "@/components/generation-select";
import { NumberTicker } from "@/components/motion/number-ticker";
import type { ListLayout } from "@/components/columns-panel";
import { defaultGeneration } from "@/features/played-game/played-game";
import { MAX_TYPES, parseTypes, toggleType, type PokedexSearch } from "@/features/pokedex/search";

type Reference = {
  types: { identifier: string; name: string }[];
  generations: { id: number }[];
};

const TRACKING = [
  [undefined, "Tous"],
  ["captures", "Capturés"],
  ["manquants", "Manquants"],
] as const;

const formatCount = (value: number) => value.toLocaleString("fr-FR");

/** Le résumé reste visible quand la colonne n'a pas la place pour les réglages. */
export function PokemonFilters({
  layout,
  reference,
  type,
  gen,
  suivi,
  resultCount,
  onChange,
  children,
}: {
  layout: ListLayout;
  reference: Reference;
  type: string | undefined;
  gen: number;
  suivi: PokedexSearch["suivi"];
  resultCount: number;
  /** Appelé avec `replace = false` quand le changement doit créer une entrée d'historique. */
  onChange: (patch: Partial<PokedexSearch>, replace?: boolean) => void;
  /** Le champ de recherche. */
  children: ReactNode;
}) {
  const selectedTypes = parseTypes(type);
  const defaultGen = defaultGeneration();
  const page = layout === "page";
  const filters = selectedTypes.map((identifier) => ({
    label: reference.types.find((entry) => entry.identifier === identifier)?.name ?? identifier,
    remove: () => onChange({ type: toggleType(type, identifier) }),
  }));
  if (gen !== defaultGen) {
    filters.push({
      label: `Génération ${gen}`,
      remove: () => onChange({ gen: defaultGen }, false),
    });
  }
  if (suivi) {
    filters.push({
      label: suivi === "captures" ? "Capturés" : "Manquants",
      remove: () => onChange({ suivi: undefined }),
    });
  }
  const reset = () => onChange({ type: undefined, suivi: undefined, gen: defaultGen }, false);
  const settings = (
    <>
      <GenerationSelect
        value={gen}
        generations={reference.generations.map(({ id }) => id)}
        onValueChange={(next) => onChange({ gen: next }, false)}
        hideLabel
      />
      <FilterSection label="Ma collection">
        {TRACKING.map(([value, label]) => (
          <Chip key={label} pressed={suivi === value} onClick={() => onChange({ suivi: value })}>
            {label}
          </Chip>
        ))}
      </FilterSection>
      <section className="flex flex-col gap-2">
        <h3 className="caption text-muted-foreground">Types · {MAX_TYPES} au choix</h3>
        <ToggleGroup
          multiple
          aria-label="Types"
          value={selectedTypes}
          onValueChange={(next) =>
            onChange({ type: next.slice(-MAX_TYPES).join(",") || undefined })
          }
          variant="outline"
          size="sm"
        >
          {reference.types.map(({ identifier, name }) => (
            <ToggleGroupItem key={identifier} value={identifier}>
              {selectedTypes.includes(identifier) ? (
                <CheckIcon
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-in motion-safe:zoom-in-50"
                />
              ) : (
                <img src={`/pokemon-types/${identifier}.svg`} alt="" width={16} height={16} />
              )}
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </section>
    </>
  );

  return (
    <div
      className={cn(
        "flex min-w-0 shrink-0 flex-col gap-2 p-2",
        page ? "xl:w-72 xl:overflow-y-auto xl:py-3" : "border-b p-3",
      )}
    >
      <div className="flex items-center gap-2">
        {children}
        <Dialog>
          <DialogTrigger
            render={<Button variant="outline" className={page ? "xl:hidden" : undefined} />}
          >
            <SlidersHorizontalIcon data-icon="inline-start" /> Filtres
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Filtres du Pokédex</DialogTitle>
              <DialogDescription>
                Combinez une génération, votre collection et deux types au maximum.
              </DialogDescription>
            </DialogHeader>
            <div className="flex min-h-0 flex-col gap-5 overflow-y-auto p-1">{settings}</div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={reset} disabled={!filters.length}>
                Tout effacer
              </Button>
              <DialogClose render={<Button className="flex-1" />}>
                Voir {formatCount(resultCount)} Pokémon
              </DialogClose>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <p className="flex items-center gap-1 caption" aria-live="polite" aria-atomic="true">
          <NumberTicker
            value={resultCount}
            format={formatCount}
            duration={0.28}
            stagger={0}
            startOnView={false}
          />
          Pokémon
        </p>
        {filters.length ? (
          <Button type="button" variant="ghost" size="xs" onClick={reset}>
            Tout effacer
          </Button>
        ) : (
          <span className={cn("caption text-muted-foreground", page && "xl:hidden")}>
            Génération {gen}
          </span>
        )}
      </div>
      {page && <div className="mt-2 hidden flex-col gap-5 border-t pt-5 xl:flex">{settings}</div>}
      {filters.length > 0 && (
        <div
          role="group"
          aria-label="Filtres actifs"
          className={cn("flex flex-wrap gap-1.5", page && "xl:mt-2 xl:border-t xl:pt-4")}
        >
          {filters.map(({ label, remove }) => (
            <Button
              key={label}
              type="button"
              variant="secondary"
              size="xs"
              onClick={remove}
              aria-label={`Retirer le filtre ${label}`}
            >
              {label} <XIcon data-icon="inline-end" />
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

export function FilterSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="px-1 caption text-muted-foreground">{label}</h3>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </section>
  );
}

export function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={pressed ? "default" : "outline"}
      aria-pressed={pressed}
      data-cuelume-toggle=""
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
