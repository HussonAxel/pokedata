import { cn } from "@pokedata/ui/lib/utils";
import type { CSSProperties } from "react";

import { STAT_LABELS, STAT_SHORT_LABELS } from "@/features/pokedex/detail-format";
import { statRange } from "@/features/pokedex/stat-range";
import { isHighStat } from "@/features/pokedex/summary";

/** Au-delà, la barre est pleine : seuls quelques Pokémon dépassent 200, et le chiffre le dit. */
const FULL_BAR = 200;

/**
 * Statistiques de base : valeur et barre, dans la teinte du type de la page (`data-type`). Une
 * statistique parmi les plus hautes a une barre foncée. À droite, minimum et maximum au niveau 100.
 */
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
    <div className="@container flex flex-col gap-4">
      <dl className="flex flex-col gap-2.5">
        {stats.map(({ identifier, value }) => {
          const range = statRange(identifier, value, generation);
          const name = STAT_LABELS[identifier] ?? identifier;
          return (
            <div
              key={identifier}
              className="grid grid-cols-[4.25rem_2.25rem_minmax(0,1fr)] items-center gap-2.5 @sm:grid-cols-[4.25rem_2.25rem_minmax(0,1fr)_4.75rem]"
            >
              <dt className="text-sm text-muted-foreground">
                <span aria-hidden="true">{STAT_SHORT_LABELS[identifier] ?? name}</span>
                <span className="sr-only">{name}</span>
              </dt>
              <dd className="text-right text-lg leading-none display">{value}</dd>
              <dd aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full w-(--stat-width) rounded-full",
                    isHighStat(identifier, value) ? "type-bar-strong" : "type-bar",
                  )}
                  style={
                    {
                      "--stat-width": `${Math.min((value / FULL_BAR) * 100, 100)}%`,
                    } as CSSProperties
                  }
                />
              </dd>
              <dd className="text-right text-xs text-muted-foreground tabular-nums @max-sm:sr-only">
                <span className="sr-only">au niveau 100, de </span>
                {range.min}–{range.max}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="flex items-baseline justify-between gap-3 border-t pt-3">
        <span className="flex items-baseline gap-2">
          <span className="text-sm text-muted-foreground">Total</span>
          <span className="text-2xl leading-none display">{total}</span>
        </span>
        <span aria-hidden="true" className="text-xs text-muted-foreground @max-sm:hidden">
          min–max au niveau 100
        </span>
      </p>
    </div>
  );
}
