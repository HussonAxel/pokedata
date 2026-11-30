import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useParams, useSearch } from "@tanstack/react-router";
import { useMemo } from "react";

import { CatalogColumn } from "@/features/encyclopedia/catalog-column";
import { CustomDexSprite } from "@/features/custom-dex/sprite";
import { customDexIndexOptions, customDexLocationsOptions } from "@/features/custom-dex/queries";
import { keepCustomDexTab } from "@/features/custom-dex/search";
import { DexNumber } from "@/features/pokedex/dex-number";
import { TypeBadge } from "@/features/pokedex/type-badge";

type ColumnProps = { mobile: boolean; className?: string; onSelect?: () => void };

/** Le jeu consulté : la colonne est montée par la coquille, hors de la route. */
function useDexId() {
  const { dexId = "" } = useParams({ strict: false });
  const { q, onglet } = useSearch({ strict: false });
  return { dexId, q, onglet: keepCustomDexTab(onglet) };
}

/** Espèces et formes d'un dex custom ; les formes de puissance sont sur la fiche de leur espèce. */
export function CustomDexPokemonColumn(props: ColumnProps) {
  const { dexId, q, onglet } = useDexId();
  const { data } = useSuspenseQuery(customDexIndexOptions(dexId));
  const entries = useMemo(
    () =>
      (data?.entries ?? []).map((entry) => ({
        identifier: entry.identifier,
        name: entry.fullName,
        media: <CustomDexSprite spriteId={entry.spriteId} />,
        meta: (
          <span className="flex items-center gap-3">
            {entry.nationalId !== null ? (
              <DexNumber value={entry.nationalId} className="shrink-0 text-sm" />
            ) : null}
            <span className="flex gap-1 [&_img]:size-4">
              {entry.types.map((identifier) => (
                <TypeBadge key={identifier} identifier={identifier} />
              ))}
            </span>
          </span>
        ),
      })),
    [data],
  );

  return (
    <CatalogColumn
      {...props}
      basePath={`/dex-custom/${dexId}`}
      label="pokémon"
      entries={entries}
      showGeneration={false}
      renderLink={(entry, onSelect) => (
        <Link
          to="/dex-custom/$dexId/$pokemonId"
          params={{ dexId, pokemonId: entry.identifier }}
          search={{ q, onglet }}
          resetScroll={false}
          onClick={onSelect}
        />
      )}
    />
  );
}

/** Lieux d'un dex custom qui ont une table d'apparition. */
export function CustomDexLocationColumn(props: ColumnProps) {
  const { dexId, q } = useDexId();
  const { data } = useSuspenseQuery(customDexLocationsOptions(dexId));
  const entries = useMemo(
    () =>
      (data?.entries ?? []).map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        meta: `${entry.speciesCount} Pokémon`,
      })),
    [data],
  );

  return (
    <CatalogColumn
      {...props}
      basePath={`/dex-custom/${dexId}/lieux`}
      label="lieux"
      entries={entries}
      showGeneration={false}
      renderLink={(entry, onSelect) => (
        <Link
          to="/dex-custom/$dexId/lieux/$lieuId"
          params={{ dexId, lieuId: entry.identifier }}
          search={{ q }}
          resetScroll={false}
          onClick={onSelect}
        />
      )}
    />
  );
}
