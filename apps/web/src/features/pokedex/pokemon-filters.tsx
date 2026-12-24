import { Button } from "@pokedata/ui/components/button";
import { cn } from "@pokedata/ui/lib/utils";
import type { ReactNode } from "react";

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

/**
 * Filtres du Pokédex, toujours visibles : en colonne à côté de la grille sur un grand écran, en
 * rangées qui défilent sinon.
 */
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
  const active = selectedTypes.length > 0 || gen !== defaultGeneration() || suivi !== undefined;
  const page = layout === "page";

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-2 p-2",
        page ? "xl:w-68 xl:gap-5 xl:overflow-y-auto xl:py-3" : "border-b p-3",
      )}
    >
      {children}
      <FilterRow label="Ma collection" page={page}>
        {TRACKING.map(([value, label]) => (
          <Chip key={label} pressed={suivi === value} onClick={() => onChange({ suivi: value })}>
            {label}
          </Chip>
        ))}
      </FilterRow>
      <FilterRow label="Génération" page={page}>
        {reference.generations.map(({ id }) => (
          <Chip key={id} pressed={gen === id} onClick={() => onChange({ gen: id }, false)}>
            <span aria-hidden="true">G{id}</span>
            <span className="sr-only">Génération {id}</span>
          </Chip>
        ))}
      </FilterRow>
      <FilterRow label={`Type (${MAX_TYPES} au plus)`} page={page}>
        {reference.types.map((entry) => (
          <Chip
            key={entry.identifier}
            pressed={selectedTypes.includes(entry.identifier)}
            onClick={() => onChange({ type: toggleType(type, entry.identifier) })}
          >
            <img
              src={`/pokemon-types/${entry.identifier}.svg`}
              alt=""
              width={16}
              height={16}
              className="size-4 object-contain"
            />
            {entry.name}
          </Chip>
        ))}
      </FilterRow>
      <div className="flex min-h-7 items-center justify-between gap-2 px-1">
        <p className="caption text-muted-foreground" aria-live="polite">
          {resultCount.toLocaleString("fr-FR")} Pokémon
        </p>
        {active ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() =>
              onChange({ type: undefined, suivi: undefined, gen: defaultGeneration() }, false)
            }
          >
            Tout effacer
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** Une rangée de filtres : défile sur petit écran, titrée et repliée sur plusieurs lignes en colonne. */
function FilterRow({
  label,
  page,
  children,
}: {
  label: string;
  page: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-label={label} className="flex min-w-0 flex-col gap-2">
      <h2 className={cn("px-1 caption text-muted-foreground", page ? "max-xl:sr-only" : "sr-only")}>
        {label}
      </h2>
      <div
        className={cn(
          "relative -mx-2 no-scrollbar flex gap-1.5 overflow-x-auto px-2 py-0.5",
          page && "xl:mx-0 xl:flex-wrap xl:overflow-visible xl:px-0",
        )}
      >
        {children}
      </div>
    </section>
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
