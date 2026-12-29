import {
  RECIPES,
  REGIONS,
  canPay,
  craft,
  scaleCost,
  type Dex,
  type GameState,
  type RecipeId,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { Input } from "@pokedata/ui/components/input";
import { Progress } from "@pokedata/ui/components/progress";
import { Switch } from "@pokedata/ui/components/switch";
import { cn } from "@pokedata/ui/lib/utils";
import { useDeferredValue, useMemo, useState } from "react";

import { matchesSearch, normalizeSearch } from "@/lib/text-search";

import { CostList, MonSprite, ResourceIcon, formatAmount } from "./foyer-ui";
import type { Apply } from "./use-foyer-game";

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
              className="flex flex-col gap-1.5 rounded-2xl border border-transparent bg-card px-4 py-3 text-left outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-foreground"
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">
                  {value ? REGIONS[value - 1] : "National"}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {count}/{pool.length}
                </span>
              </span>
              <Progress aria-label="Espèces capturées" value={count} max={pool.length} size="sm" />
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          id="foyer-dex-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nom ou numéro"
          aria-label="Rechercher dans le Pokédex"
          className="min-w-0 flex-1 sm:max-w-80"
        />
        <label
          htmlFor="foyer-dex-reveal"
          className="ml-auto flex items-center gap-2 text-sm text-muted-foreground"
        >
          Tout révéler (dev)
          <Switch id="foyer-dex-reveal" checked={reveal} onCheckedChange={setReveal} />
        </label>
      </div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-10">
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
                  "flex w-full flex-col items-center gap-1 rounded-2xl p-2.5 text-center outline-none enabled:hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
                  status === "caught" ? "bg-card" : "border border-dashed",
                )}
              >
                <span className="text-xs text-muted-foreground tabular-nums">
                  {String(species.id).padStart(4, "0")}
                </span>
                {visible ? (
                  <MonSprite
                    speciesId={species.id}
                    className={cn("size-14", status !== "caught" && "opacity-50 grayscale")}
                  />
                ) : (
                  <span className="grid size-14 place-items-center text-lg text-muted-foreground">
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
          <li key={id} className="flex flex-col gap-3 rounded-3xl bg-card p-5">
            <div className="flex items-center gap-3">
              <ResourceIcon id={id} className="size-12" />
              <div className="flex flex-col">
                <h3 className="text-xl leading-tight display">{recipe.name}</h3>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatAmount(state.resources[id])} en stock
                </span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">{recipe.description}</p>
            <CostList cost={recipe.cost} state={state} />
            <div className="mt-auto flex gap-2">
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
                En fabriquer 5
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
