import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useSearch } from "@tanstack/react-router";
import { useMemo } from "react";

import { CatalogColumn } from "@/features/encyclopedia/catalog-column";
import { ItemSprite } from "@/features/encyclopedia/item-sprite";
import { MECHANICS } from "@/features/encyclopedia/mechanics";
import {
  itemListOptions,
  locationListOptions,
  moveListOptions,
  talentListOptions,
} from "@/features/encyclopedia/queries";
import { MoveCategoryIcon } from "@/features/pokedex/detail/moves";
import { LAST_ENCOUNTER_GENERATION } from "@/features/pokedex/generation";
import { LATEST_GENERATION } from "@/features/pokedex/search";
import { TypeBadge } from "@/features/pokedex/type-badge";

type ColumnProps = { mobile: boolean; className?: string; onSelect?: () => void };

/** Portée des listes : la génération de l'URL, la recherche reste à la colonne. */
function useListScope() {
  const { gen = LATEST_GENERATION, q } = useSearch({ strict: false });
  return { scope: { locale: "fr" as const, generationId: gen }, gen, q };
}

export function TalentColumn(props: ColumnProps) {
  const { scope, gen, q } = useListScope();
  const { data } = useSuspenseQuery(talentListOptions(scope));
  const entries = useMemo(
    () =>
      data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        englishName: entry.englishName,
      })),
    [data.entries],
  );

  return (
    <CatalogColumn
      {...props}
      basePath="/encyclopedie/talents"
      label="talents"
      entries={entries}
      renderLink={(entry, onSelect) => (
        <Link
          to="/encyclopedie/talents/$talentId"
          params={{ talentId: entry.identifier }}
          search={{ gen, q }}
          resetScroll={false}
          onClick={onSelect}
        />
      )}
    />
  );
}

export function MoveColumn(props: ColumnProps) {
  const { scope, gen, q } = useListScope();
  const { data } = useSuspenseQuery(moveListOptions(scope));
  const entries = useMemo(
    () =>
      data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        englishName: entry.englishName,
        media: <TypeBadge identifier={entry.type} />,
        meta: (
          <span className="flex items-center gap-2 whitespace-nowrap">
            <MoveCategoryIcon damageClass={entry.damageClass} />
            {entry.power ? <span className="truncate">Puissance {entry.power}</span> : null}
          </span>
        ),
      })),
    [data.entries],
  );

  return (
    <CatalogColumn
      {...props}
      basePath="/encyclopedie/attaques"
      label="attaques"
      entries={entries}
      renderLink={(entry, onSelect) => (
        <Link
          to="/encyclopedie/attaques/$attaqueId"
          params={{ attaqueId: entry.identifier }}
          search={{ gen, q }}
          resetScroll={false}
          onClick={onSelect}
        />
      )}
    />
  );
}

export function ItemColumn(props: ColumnProps) {
  const { scope, gen, q } = useListScope();
  const { data } = useSuspenseQuery(itemListOptions(scope));
  const entries = useMemo(
    () =>
      data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        englishName: entry.englishName,
        media: <ItemSprite identifier={entry.identifier} />,
        meta: entry.machineMove ?? entry.category ?? undefined,
      })),
    [data.entries],
  );

  return (
    <CatalogColumn
      {...props}
      basePath="/encyclopedie/objets"
      label="objets"
      entries={entries}
      renderLink={(entry, onSelect) => (
        <Link
          to="/encyclopedie/objets/$objetId"
          params={{ objetId: entry.identifier }}
          search={{ gen, q }}
          resetScroll={false}
          onClick={onSelect}
        />
      )}
    />
  );
}

const ENCOUNTER_GENERATIONS = Array.from(
  { length: LAST_ENCOUNTER_GENERATION },
  (_, index) => index + 1,
);

/** Lieux qui ont des Pokémon sauvages, région par région ; la recherche trouve aussi la région. */
export function LocationColumn(props: ColumnProps) {
  const { gen = LAST_ENCOUNTER_GENERATION, q } = useSearch({ strict: false });
  const { data } = useSuspenseQuery(locationListOptions({ locale: "fr", generationId: gen }));
  const entries = useMemo(
    () =>
      data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        englishName: entry.englishName,
        keywords: entry.region,
        meta: [entry.region, `${entry.pokemon} Pokémon`].filter(Boolean).join(" · "),
      })),
    [data.entries],
  );

  return (
    <CatalogColumn
      {...props}
      basePath="/encyclopedie/lieux"
      label="lieux"
      entries={entries}
      generations={ENCOUNTER_GENERATIONS}
      renderLink={(entry, onSelect) => (
        <Link
          to="/encyclopedie/lieux/$lieuId"
          params={{ lieuId: entry.identifier }}
          search={{ gen, q }}
          resetScroll={false}
          onClick={onSelect}
        />
      )}
    />
  );
}

const MECHANIC_ENTRIES = MECHANICS.map((entry) => ({
  identifier: entry.slug,
  name: entry.title,
  meta: "À venir",
}));

/** Mécaniques de jeu : une liste fixe, sans requête ni génération. */
export function MechanicColumn(props: ColumnProps) {
  const { q } = useSearch({ strict: false });

  return (
    <CatalogColumn
      {...props}
      basePath="/encyclopedie/mecaniques"
      label="mécaniques"
      entries={MECHANIC_ENTRIES}
      showGeneration={false}
      renderLink={(entry, onSelect) => (
        <Link
          to="/encyclopedie/mecaniques/$slug"
          params={{ slug: entry.identifier }}
          search={{ q }}
          resetScroll={false}
          onClick={onSelect}
        />
      )}
    />
  );
}
