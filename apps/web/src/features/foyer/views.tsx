import {
  RECIPES,
  REGIONS,
  canPay,
  craft,
  scaleCost,
  type ActionResult,
  type Dex,
  type GameState,
  type RecipeId,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { cn } from "@pokedata/ui/lib/utils";
import { type CSSProperties, useDeferredValue, useMemo, useState } from "react";

import { matchesSearch, normalizeSearch } from "@/lib/text-search";

import { CostList, MonSprite, formatAmount } from "./foyer-ui";

type Apply = (result: ActionResult, success?: string) => boolean;

function Progress({ value, total }: { value: number; total: number }) {
  return (
    <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div
        className="h-full w-(--progress) rounded-full bg-primary"
        style={{ "--progress": `${total ? (value / total) * 100 : 0}%` } as CSSProperties}
      />
    </div>
  );
}

/** Les 1025 espèces, par région ; les inconnues restent masquées. */
export function DexView({
  state,
  dex,
  onSelectSpecies,
}: {
  state: GameState;
  dex: Dex;
  onSelectSpecies: (speciesId: number) => void;
}) {
  const [region, setRegion] = useState(0);
  const [query, setQuery] = useState("");
  const [reveal, setReveal] = useState(false);
  const search = useDeferredValue(normalizeSearch(query));
  const caught = useMemo(() => new Set(state.caught), [state.caught]);
  const seen = useMemo(() => new Set(state.seen), [state.seen]);
  const all = useMemo(() => [...dex.values()], [dex]);

  const rows = all.filter(
    (species) =>
      (!region || species.generation === region) &&
      (!search ||
        String(species.id) === search ||
        ((reveal || seen.has(species.id)) && matchesSearch(normalizeSearch(species.name), search))),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[0, ...REGIONS.map((_, index) => index + 1)].map((value) => {
          const pool = value ? all.filter((species) => species.generation === value) : all;
          const count = pool.filter((species) => caught.has(species.id)).length;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={region === value}
              onClick={() => setRegion(value)}
              className="flex flex-col gap-1 rounded-lg border bg-card px-3 py-2 text-left aria-pressed:border-primary"
            >
              <span className="text-xs font-semibold">
                {value ? REGIONS[value - 1] : "National"}
              </span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {count} / {pool.length}
              </span>
              <Progress value={count} total={pool.length} />
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          id="foyer-dex-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nom ou numéro…"
          aria-label="Rechercher dans le Pokédex"
          className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm"
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            id="foyer-dex-reveal"
            type="checkbox"
            checked={reveal}
            onChange={(event) => setReveal(event.target.checked)}
          />
          Tout révéler (dev)
        </label>
      </div>
      <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 lg:grid-cols-8">
        {rows.map((species) => {
          const status = caught.has(species.id)
            ? "caught"
            : seen.has(species.id)
              ? "seen"
              : "unknown";
          const visible = reveal || status !== "unknown";
          return (
            <li key={species.id}>
              <button
                type="button"
                disabled={!visible}
                onClick={() => onSelectSpecies(species.id)}
                className={cn(
                  "flex w-full flex-col items-center gap-0.5 rounded-lg p-1.5 text-center",
                  status === "caught" ? "bg-card shadow-xs" : "border border-dashed",
                )}
              >
                <span className="font-mono text-xs text-muted-foreground">
                  #{String(species.id).padStart(4, "0")}
                </span>
                {visible ? (
                  <MonSprite
                    speciesId={species.id}
                    className={cn(status !== "caught" && "opacity-50 grayscale")}
                  />
                ) : (
                  <span className="grid size-12 place-items-center text-lg text-muted-foreground">
                    ?
                  </span>
                )}
                <span
                  className={cn(
                    "w-full truncate text-xs font-medium",
                    status !== "caught" && "text-muted-foreground",
                  )}
                >
                  {visible ? species.name : "???"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function WorkshopView({ state, apply }: { state: GameState; apply: Apply }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {(Object.keys(RECIPES) as RecipeId[]).map((id) => {
        const recipe = RECIPES[id];
        return (
          <li key={id} className="flex flex-col gap-2 rounded-xl border bg-card p-4">
            <h3 className="font-heading text-lg font-medium">
              {recipe.name}{" "}
              <span className="font-mono text-sm text-muted-foreground tabular-nums">
                · {formatAmount(state.resources[id])} en stock
              </span>
            </h3>
            <p className="text-sm text-muted-foreground">{recipe.description}</p>
            <CostList cost={recipe.cost} state={state} />
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={!canPay(state, recipe.cost)}
                onClick={() => apply(craft(state, id, 1), `${recipe.name} fabriqué.`)}
              >
                Fabriquer
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!canPay(state, scaleCost(recipe.cost, 5))}
                onClick={() => apply(craft(state, id, 5), `5 × ${recipe.name} fabriqués.`)}
              >
                ×5
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
