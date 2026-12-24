import { Button } from "@pokedata/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pokedata/ui/components/table";
import { Link } from "@tanstack/react-router";
import { ArrowDownIcon } from "lucide-react";
import { useState } from "react";

import { statValue, type StatIdentifier } from "@/features/advanced-search/search";
import { STAT_LABELS, STAT_SHORT_LABELS } from "@/features/pokedex/detail-format";
import { formatDexNumber } from "@/features/pokedex/dex-number";
import { spriteUrl } from "@/features/pokedex/sprites";
import { TypeBadge } from "@/features/pokedex/type-badge";

/** Lignes ajoutées à chaque fois : une recherche large compte plus de mille variétés. */
const PAGE_SIZE = 60;

export type VarietyRow = {
  id: number;
  identifier: string;
  dexNumber: number;
  name: string;
  types: string[];
  stats: Record<string, number>;
};

/** Abrégés de colonne : les sept statistiques tiennent à côté des critères. */
const COLUMN_LABELS: Record<string, string> = {
  ...STAT_SHORT_LABELS,
  "special-attack": "A. Spé.",
  "special-defense": "D. Spé.",
};

/** Variétés trouvées, une statistique par colonne ; un en-tête trie la liste. */
export function VarietyTable({
  rows,
  stats,
  sort,
  gen,
  onSort,
}: {
  rows: VarietyRow[];
  stats: StatIdentifier[];
  sort: StatIdentifier | undefined;
  gen: number;
  /** `undefined` : retour à l'ordre du Pokédex. */
  onSort: (stat: StatIdentifier | undefined) => void;
}) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const remaining = rows.length - limit;

  return (
    <div className="flex flex-col items-start gap-4">
      <Table className="min-w-[40rem]">
        <TableHeader>
          <TableRow>
            <TableHead>Pokémon</TableHead>
            <TableHead>Types</TableHead>
            {stats.map((stat) => (
              <TableHead
                key={stat}
                className="text-right"
                aria-sort={sort === stat ? "descending" : undefined}
              >
                <Button
                  variant={sort === stat ? "secondary" : "ghost"}
                  size="xs"
                  title={`Trier par ${STAT_LABELS[stat] ?? "total"}`}
                  data-cuelume-toggle=""
                  onClick={() => onSort(sort === stat ? undefined : stat)}
                >
                  {COLUMN_LABELS[stat] ?? "Total"}
                  {sort === stat ? <ArrowDownIcon data-icon="inline-end" /> : null}
                </Button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.slice(0, limit).map((row) => (
            <TableRow key={row.id}>
              <TableCell variant="label" className="whitespace-normal">
                <Link
                  to="/pokedex/$pokemonId"
                  params={{ pokemonId: row.identifier }}
                  search={{ gen }}
                  className="flex items-center gap-2 hover:underline"
                >
                  <img
                    src={spriteUrl(row.id)}
                    alt=""
                    width={40}
                    height={40}
                    loading="lazy"
                    decoding="async"
                    className="size-10 shrink-0 object-contain"
                  />
                  <span className="font-mono text-xs text-muted-foreground tabular-nums @5xl/page:@max-6xl/page:hidden">
                    {formatDexNumber(row.dexNumber)}
                  </span>
                  {row.name}
                </Link>
              </TableCell>
              <TableCell>
                <span className="flex gap-1">
                  {row.types.map((identifier) => (
                    <TypeBadge key={identifier} identifier={identifier} />
                  ))}
                </span>
              </TableCell>
              {stats.map((stat) => (
                <TableCell key={stat} variant="numeric">
                  {statValue(row.stats, stat) ?? "—"}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {remaining > 0 ? (
        <Button variant="outline" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Afficher plus ({remaining.toLocaleString("fr-FR")} restants)
        </Button>
      ) : null}
    </div>
  );
}
