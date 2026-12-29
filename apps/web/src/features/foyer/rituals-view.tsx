import {
  GUARDIAN_AURA,
  REGIONS,
  canPay,
  performRitual,
  regionLegends,
  ritualFor,
  type Dex,
  type GameState,
  type RitualStatus,
} from "@pokedata/game";
import { Badge } from "@pokedata/ui/components/badge";
import { Button } from "@pokedata/ui/components/button";
import { Progress } from "@pokedata/ui/components/progress";
import { ToggleGroup, ToggleGroupItem } from "@pokedata/ui/components/toggle-group";
import { cn } from "@pokedata/ui/lib/utils";
import { Check } from "lucide-react";
import { useState } from "react";

import { TypeBadge } from "@/features/pokedex/type-badge";

import { CostList, MonSprite } from "./foyer-ui";
import type { Apply } from "./use-foyer-game";

const STATUS: Record<
  RitualStatus,
  { label: string; variant: "outline" | "default" | "secondary" }
> = {
  locked: { label: "Conditions à remplir", variant: "outline" },
  ready: { label: "Rituel possible", variant: "default" },
  summoned: { label: "Invoqué", variant: "secondary" },
  caught: { label: "Au foyer", variant: "secondary" },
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

      <ToggleGroup
        aria-label="Région"
        variant="outline"
        size="sm"
        value={[String(region)]}
        onValueChange={([next]) => next && setRegion(Number(next))}
      >
        {REGIONS.map((name, index) => {
          const list = regionLegends(dex, index + 1);
          const owned = list.filter((species) => state.caught.includes(species.id)).length;
          return (
            <ToggleGroupItem key={name} value={String(index + 1)}>
              {name}{" "}
              <span className="text-xs tabular-nums opacity-70">
                {owned}/{list.length}
              </span>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>

      {legends.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun légendaire dans cette région.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {legends.map((species) => {
            const ritual = ritualFor(state, dex, species);
            const known = seen.has(species.id) || ritual.status !== "locked";
            const status = STATUS[ritual.status];
            return (
              <li key={species.id} className="flex flex-col gap-3 rounded-3xl bg-card p-5">
                <div className="flex items-center gap-3">
                  <MonSprite
                    speciesId={species.id}
                    className={cn("size-24", !known && "opacity-60 brightness-0 dark:invert")}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-xs text-muted-foreground">
                      N° {String(species.id).padStart(4, "0")}
                      {ritual.mythical && " · fabuleux"}
                    </span>
                    <h3 className="text-xl leading-tight display">
                      {known ? species.name : "???"}
                    </h3>
                    <div className="flex items-center gap-1">
                      {species.types.map((type) => (
                        <TypeBadge key={type} identifier={type} />
                      ))}
                      <span className="ml-auto text-xs text-muted-foreground">
                        niv. {ritual.level}
                      </span>
                    </div>
                  </div>
                </div>
                <Badge variant={status.variant}>
                  {ritual.status === "caught" && <Check aria-hidden="true" />}
                  {ritual.status === "summoned"
                    ? `Invoqué : il attend le gardien de ${REGIONS[region - 1]}`
                    : status.label}
                </Badge>

                {ritual.lore && (
                  <p className="text-sm text-muted-foreground italic">{ritual.lore}</p>
                )}
                {ritual.status !== "caught" && (
                  <ul className="flex flex-col gap-2">
                    {ritual.requirements.map((requirement) => (
                      <li key={requirement.label} className="flex flex-col gap-1 text-sm">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={cn(!requirement.met && "text-muted-foreground")}>
                            {requirement.label}
                          </span>
                          <span className="text-xs tabular-nums">
                            {Math.min(requirement.current, requirement.target)} /{" "}
                            {requirement.target}
                          </span>
                        </span>
                        <Progress
                          aria-label={requirement.label}
                          value={Math.min(requirement.current, requirement.target)}
                          max={requirement.target}
                          tone={requirement.met ? "success" : "default"}
                        />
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
