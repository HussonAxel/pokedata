import { cn } from "@pokedata/ui/lib/utils";
import type { ComponentProps, CSSProperties } from "react";

import { STAT_LABELS, STAT_SHORT_LABELS } from "@/features/pokedex/detail-format";
import { statRange } from "@/features/pokedex/stat-range";

const HIGHEST_BASE_STAT = 255;

/** Statistiques de base : valeur, barre, puis minimum et maximum au niveau 100. */
export function StatLines({
  stats,
  total,
  generation,
}: {
  stats: { identifier: string; value: number }[];
  total: number;
  /** Les bornes se calculent selon les règles de cette génération. */
  generation: number;
}) {
  return (
    <dl className="flex flex-col gap-3">
      {stats.map(({ identifier, value }) => {
        const range = statRange(identifier, value, generation);
        return (
          <Line key={identifier}>
            <StatName identifier={identifier} />
            <dd className="text-right font-dot text-base font-black tabular-nums">{value}</dd>
            <dd aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                data-stat={identifier}
                className="h-full w-(--stat-width) rounded-full bg-(--stat)"
                style={
                  {
                    "--stat-width": `${Math.min((value / HIGHEST_BASE_STAT) * 100, 100)}%`,
                  } as CSSProperties
                }
              />
            </dd>
            <dd className="text-right text-xs text-muted-foreground tabular-nums">
              <span className="sr-only">minimum </span>
              {range.min}
            </dd>
            <dd className="text-right text-xs text-muted-foreground tabular-nums">
              <span className="sr-only">maximum </span>
              {range.max}
            </dd>
          </Line>
        );
      })}
      <Line className="border-t border-dashed pt-3">
        <dt className="label-mono">Total</dt>
        <dd className="text-right font-dot text-base font-black tabular-nums">{total}</dd>
        {/* En-têtes des deux dernières colonnes, au pied comme sur Pokémon Database. */}
        <span
          aria-hidden="true"
          className="col-start-4 text-right label-mono text-muted-foreground"
        >
          Min
        </span>
        <span aria-hidden="true" className="text-right label-mono text-muted-foreground">
          Max
        </span>
      </Line>
    </dl>
  );
}

function Line({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "grid grid-cols-[4.75rem_3ch_minmax(0,1fr)_3ch_3ch] items-center gap-3 @lg:grid-cols-[minmax(0,7rem)_3ch_minmax(0,1fr)_3ch_3ch]",
        className,
      )}
      {...props}
    />
  );
}

/** Abrégé sur mobile, pour laisser sa place à la barre. */
function StatName({ identifier }: { identifier: string }) {
  const name = STAT_LABELS[identifier] ?? identifier;

  return (
    <dt className="label-mono text-muted-foreground">
      <span aria-hidden="true" className="@lg:hidden">
        {STAT_SHORT_LABELS[identifier] ?? name}
      </span>
      <span className="@max-lg:sr-only">{name}</span>
    </dt>
  );
}
