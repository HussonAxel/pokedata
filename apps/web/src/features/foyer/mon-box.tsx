import {
  BUILDINGS,
  bestWorkerBuilding,
  isDay,
  placedName,
  productionKind,
  workerEfficiency,
  isAway,
  type Dex,
  type GameState,
} from "@pokedata/game";
import { useDeferredValue, useState } from "react";

import { matchesSearch, normalizeSearch } from "@/lib/text-search";

import { EfficiencyPill, MonSprite } from "./foyer-ui";

/** La boîte : tous les Pokémon du foyer, les meilleurs travailleurs en premier. */
export function MonBox({
  state,
  dex,
  onSelectMon,
}: {
  state: GameState;
  dex: Dex;
  onSelectMon: (uid: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [freeOnly, setFreeOnly] = useState(true);
  const search = useDeferredValue(normalizeSearch(query));
  const day = isDay(state.lastTick) ? 1 : 0;

  const rows = state.mons
    .map((mon) => ({ mon, species: dex.get(mon.speciesId) }))
    .filter(
      (row): row is { mon: typeof row.mon; species: NonNullable<typeof row.species> } =>
        !!row.species &&
        (!freeOnly || (!row.mon.job && !isAway(state, row.mon.uid))) &&
        (!search || matchesSearch(normalizeSearch(row.species.name), search)),
    )
    .map((row) => {
      const best = bestWorkerBuilding(row.species, row.mon, day);
      const kind = row.mon.job ? productionKind(state, row.mon.job) : undefined;
      const value = kind
        ? workerEfficiency(row.species, BUILDINGS[kind], row.mon, day)
        : best.value;
      return { ...row, best, value, away: isAway(state, row.mon.uid) };
    })
    .sort((a, b) => b.value - a.value);
  const free = state.mons.filter((mon) => !mon.job && !isAway(state, mon.uid)).length;

  return (
    <section className="flex min-h-0 flex-col gap-3" aria-labelledby="box-title">
      <header className="flex items-baseline justify-between gap-2">
        <h2 id="box-title" className="font-heading text-xl font-medium">
          Boîte
        </h2>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {free} libres · {state.mons.length}
        </span>
      </header>
      <div className="flex gap-2">
        <input
          id="foyer-box-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher…"
          aria-label="Rechercher dans la boîte"
          className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm"
        />
        <select
          id="foyer-box-filter"
          value={freeOnly ? "free" : "all"}
          onChange={(event) => setFreeOnly(event.target.value === "free")}
          aria-label="Filtrer la boîte"
          className="h-8 rounded-md border bg-background px-2 text-sm"
        >
          <option value="free">Sans poste</option>
          <option value="all">Tous</option>
        </select>
      </div>
      <ul className="flex max-h-96 flex-col gap-1 overflow-y-auto">
        {rows.length === 0 && (
          <li className="p-3 text-center text-sm text-muted-foreground">
            {freeOnly
              ? "Tous tes Pokémon ont un poste. Pars en expédition pour en capturer d'autres."
              : "Aucun résultat."}
          </li>
        )}
        {rows.map(({ mon, species, best, value, away }) => (
          <li key={mon.uid}>
            <button
              type="button"
              onClick={() => onSelectMon(mon.uid)}
              className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-muted"
            >
              <MonSprite speciesId={species.id} shiny={mon.shiny} className="size-10" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">
                  {species.name}{" "}
                  <span className="font-mono text-xs text-muted-foreground">niv. {mon.level}</span>
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {away
                    ? "En expédition"
                    : mon.job
                      ? `${mon.resting ? "En pause" : "Au poste"} : ${placedName(state, mon.job)}`
                      : `Idéal : ${best.building.name}`}
                </span>
              </span>
              <EfficiencyPill value={value} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
