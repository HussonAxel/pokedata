import {
  GUARDIAN_AURA,
  REGIONS,
  canPay,
  performRitual,
  regionLegends,
  ritualFor,
  type ActionResult,
  type Dex,
  type GameState,
  type RitualStatus,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { cn } from "@pokedata/ui/lib/utils";
import { type CSSProperties, useState } from "react";

import { spriteUrl } from "@/features/pokedex/sprites";
import { TypeBadge } from "@/features/pokedex/type-badge";

import { CostList } from "./foyer-ui";

type Apply = (result: ActionResult, success?: string) => boolean;

const STATUS: Record<RitualStatus, { label: string; className: string }> = {
  locked: {
    label: "Conditions à remplir",
    className: "border border-dashed text-muted-foreground",
  },
  ready: { label: "Rituel possible", className: "bg-primary text-primary-foreground" },
  summoned: { label: "Invoqué", className: "bg-chart-2/15 text-chart-2" },
  caught: { label: "Au foyer", className: "bg-success/10 text-success" },
};

/** Les légendaires de chaque région, leurs conditions et leur rituel. */
export function RitualsView({ state, dex, apply }: { state: GameState; dex: Dex; apply: Apply }) {
  const [region, setRegion] = useState(state.regions.at(-1) ?? 1);
  const seen = new Set(state.seen);
  const legends = regionLegends(dex, region);

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-prose text-sm text-muted-foreground">
        Aucun légendaire n'apparaît par hasard. Remplis les conditions de son rituel et fais
        l'offrande : il prendra la place du gardien de sa région à ta prochaine expédition. Capturé,
        il donne une aura de +{GUARDIAN_AURA * 100} % au bâtiment où il travaille.
      </p>

      <div role="tablist" aria-label="Régions" className="flex flex-wrap gap-1">
        {REGIONS.map((name, index) => {
          const value = index + 1;
          const list = regionLegends(dex, value);
          const owned = list.filter((species) => state.caught.includes(species.id)).length;
          return (
            <Button
              key={name}
              role="tab"
              aria-selected={region === value}
              size="sm"
              variant={region === value ? "default" : "outline"}
              onClick={() => setRegion(value)}
            >
              {name}{" "}
              <span className="font-mono text-xs opacity-70">
                {owned}/{list.length}
              </span>
            </Button>
          );
        })}
      </div>

      {legends.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun légendaire dans cette région.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {legends.map((species) => {
            const ritual = ritualFor(state, dex, species);
            const known = seen.has(species.id) || ritual.status !== "locked";
            const status = STATUS[ritual.status];
            return (
              <li key={species.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
                <div className="flex items-center gap-3">
                  <img
                    src={spriteUrl(species.id)}
                    alt=""
                    width={96}
                    height={96}
                    className={cn("size-20 object-contain", !known && "brightness-0 opacity-60")}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-mono text-xs text-muted-foreground">
                      #{String(species.id).padStart(4, "0")}
                      {ritual.mythical && " · fabuleux"}
                    </span>
                    <h3 className="font-heading text-xl font-medium">
                      {known ? species.name : "???"}
                    </h3>
                    <div className="flex items-center gap-1">
                      {species.types.map((type) => (
                        <TypeBadge key={type} identifier={type} />
                      ))}
                      <span className="ml-auto font-mono text-xs text-muted-foreground">
                        niv. {ritual.level}
                      </span>
                    </div>
                  </div>
                </div>
                <span
                  className={cn(
                    "self-start rounded-md px-2 py-0.5 text-xs font-medium",
                    status.className,
                  )}
                >
                  {ritual.status === "summoned"
                    ? `Invoqué : il attend le gardien de ${REGIONS[region - 1]}`
                    : status.label}
                </span>

                {ritual.lore && (
                  <p className="text-sm text-muted-foreground italic">{ritual.lore}</p>
                )}
                {ritual.status !== "caught" && (
                  <ul className="flex flex-col gap-2">
                    {ritual.requirements.map((requirement) => (
                      <li key={requirement.label} className="flex flex-col gap-1 text-sm">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={cn(!requirement.met && "text-muted-foreground")}>
                            {requirement.met ? "✓ " : ""}
                            {requirement.label}
                          </span>
                          <span className="font-mono text-xs tabular-nums">
                            {Math.min(requirement.current, requirement.target)} /{" "}
                            {requirement.target}
                          </span>
                        </span>
                        <div
                          aria-hidden="true"
                          className="h-1.5 overflow-hidden rounded-full bg-muted"
                        >
                          <div
                            className={cn(
                              "h-full w-(--done) rounded-full",
                              requirement.met ? "bg-success" : "bg-primary",
                            )}
                            style={
                              {
                                "--done": `${Math.min(1, requirement.current / requirement.target) * 100}%`,
                              } as CSSProperties
                            }
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {(ritual.status === "locked" || ritual.status === "ready") && (
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <CostList cost={ritual.cost} state={state} />
                    <Button
                      size="sm"
                      disabled={ritual.status !== "ready" || !canPay(state, ritual.cost)}
                      onClick={() =>
                        apply(
                          performRitual(state, dex, species.id),
                          `${species.name} répond à l'appel : il t'attend au bout de ta prochaine expédition à ${REGIONS[region - 1]}.`,
                        )
                      }
                    >
                      Accomplir le rituel
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
