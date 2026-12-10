import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useSearch } from "@tanstack/react-router";
import { useMemo } from "react";

import { CatalogColumn } from "@/features/encyclopedia/catalog-column";
import { VERSION_GROUPS } from "@/features/pokedex/game-version";
import { regionalDexListOptions } from "@/features/pokedex/queries";

type ColumnProps = { mobile: boolean; className?: string; onSelect?: () => void };

/** Pokédex régionaux, chacun avec les jeux qui l'utilisent. */
export function RegionalDexColumn(props: ColumnProps) {
  const { q } = useSearch({ strict: false });
  const { data } = useSuspenseQuery(regionalDexListOptions());
  const entries = useMemo(
    () =>
      data.entries.map((entry) => ({
        identifier: entry.identifier,
        name: entry.name,
        meta: entry.versionGroupIds
          .map((id) => VERSION_GROUPS[id]?.short ?? VERSION_GROUPS[id]?.name)
          .filter(Boolean)
          .join(" · "),
      })),
    [data.entries],
  );

  return (
    <CatalogColumn
      {...props}
      basePath="/pokedex/regionaux"
      label="pokédex"
      entries={entries}
      showGeneration={false}
      renderLink={(entry, onSelect) => (
        <Link
          to="/pokedex/regionaux/$pokedexId"
          params={{ pokedexId: entry.identifier }}
          search={{ q }}
          resetScroll={false}
          onClick={onSelect}
        />
      )}
    />
  );
}
