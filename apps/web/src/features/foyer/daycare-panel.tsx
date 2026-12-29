import {
  EGG_SECONDS,
  HATCH_SECONDS,
  MAX_EGGS,
  canBreed,
  daycareCompatible,
  depositParent,
  hatchEgg,
  isAway,
  withdrawParent,
  type Dex,
  type GameState,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { Progress } from "@pokedata/ui/components/progress";
import { cn } from "@pokedata/ui/lib/utils";

import { BuildingHeader } from "./building-panel";
import { MonSprite, PanelSection } from "./foyer-ui";
import type { Apply } from "./use-foyer-game";

const EGG_SPRITE =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/egg.png";

const minutes = (seconds: number) => Math.max(1, Math.ceil(seconds / 60));

/** La Pension : deux parents, leurs œufs, et l'éclosion. */
export function DaycarePanel({ state, dex, apply }: { state: GameState; dex: Dex; apply: Apply }) {
  const { parents, eggs, progress } = state.daycare;
  const residents = parents
    .map((uid) => state.mons.find((mon) => mon.uid === uid))
    .filter((mon) => !!mon);
  const compatible = daycareCompatible(state, dex);
  const partner = residents.length === 1 ? dex.get(residents[0]!.speciesId) : undefined;
  const candidates = state.mons
    .filter((mon) => !isAway(state, mon.uid))
    .map((mon) => ({ mon, species: dex.get(mon.speciesId)! }))
    .filter(({ species }) => species && !species.eggGroups?.includes("no-eggs"))
    .sort(
      (a, b) =>
        Number(partner ? canBreed(partner, b.species) : 0) -
          Number(partner ? canBreed(partner, a.species) : 0) ||
        a.species.name.localeCompare(b.species.name),
    )
    .slice(0, 12);

  return (
    <div className="flex flex-col gap-5">
      <BuildingHeader
        id="daycare"
        state={state}
        aside={`${residents.length}/2 parents · ${eggs.length}/${MAX_EGGS} œufs`}
      />
      <p className="text-sm text-muted-foreground">
        Deux Pokémon d'un même groupe d'œufs, ou un Pokémon et Métamorph, pondent un œuf toutes les{" "}
        {EGG_SECONDS / 60} minutes. Il éclot {HATCH_SECONDS / 60} minutes plus tard en la forme de
        base de la lignée, avec la nature d'un parent une fois sur deux.
      </p>

      <PanelSection title="En pension" aside={`${residents.length}/2`}>
        {residents.length === 0 && (
          <p className="text-sm text-muted-foreground">Personne pour l'instant.</p>
        )}
        {residents.map((mon) => (
          <div key={mon.uid} className="flex items-center gap-2">
            <MonSprite speciesId={mon.speciesId} shiny={mon.shiny} className="size-10" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {dex.get(mon.speciesId)?.name}{" "}
              <span className="text-xs text-muted-foreground tabular-nums">niv. {mon.level}</span>
            </span>
            <Button size="sm" variant="ghost" onClick={() => apply(withdrawParent(state, mon.uid))}>
              Reprendre
            </Button>
          </div>
        ))}
        {residents.length === 2 &&
          (compatible ? (
            <div className="flex flex-col gap-1.5 text-sm">
              <span className="text-success">Ils s'entendent bien.</span>
              {eggs.length < MAX_EGGS ? (
                <>
                  <Progress aria-label="Prochain œuf" value={progress} max={EGG_SECONDS} />
                  <span className="text-xs text-muted-foreground">
                    Prochain œuf dans {minutes(EGG_SECONDS - progress)} min.
                  </span>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">
                  La Pension est pleine : fais éclore un œuf pour qu'ils en pondent un autre.
                </span>
              )}
            </div>
          ) : (
            <p className="text-sm text-destructive">
              Ils s'ignorent : pas de groupe d'œufs en commun.
            </p>
          ))}
      </PanelSection>

      {eggs.length > 0 && (
        <PanelSection title="Œufs" aside={`${eggs.length}/${MAX_EGGS}`}>
          {eggs.map((egg) => (
            <div key={egg.id} className="flex items-center gap-3">
              <img
                src={EGG_SPRITE}
                alt=""
                width={40}
                height={40}
                className="size-10 object-contain"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-sm">
                  {egg.hatch > 0 ? `Éclot dans ${minutes(egg.hatch)} min` : "Il bouge !"}
                </span>
                <Progress
                  aria-label="Éclosion"
                  value={HATCH_SECONDS - egg.hatch}
                  max={HATCH_SECONDS}
                  size="sm"
                />
              </div>
              <Button
                size="sm"
                disabled={egg.hatch > 0}
                onClick={() => {
                  const result = hatchEgg(state, dex, egg.id);
                  if (!result.ok) return apply(result);
                  const name = dex.get(result.mon.speciesId)?.name ?? "Un bébé";
                  apply(
                    result,
                    `${name} est né${result.mon.shiny ? ", chromatique" : ""}${result.isNew ? " : nouveau dans le Pokédex !" : " !"}`,
                  );
                }}
              >
                Faire éclore
              </Button>
            </div>
          ))}
        </PanelSection>
      )}

      {residents.length < 2 && (
        <PanelSection title={partner ? `Un partenaire pour ${partner.name}` : "Confier un Pokémon"}>
          <ul className="-mx-2 flex flex-col">
            {candidates.map(({ mon, species }) => {
              const match = partner ? canBreed(partner, species) : null;
              return (
                <li key={mon.uid}>
                  <button
                    type="button"
                    onClick={() => apply(depositParent(state, dex, mon.uid))}
                    className="flex w-full items-center gap-2 rounded-2xl px-2 py-1 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <MonSprite speciesId={species.id} shiny={mon.shiny} className="size-10" />
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {species.name}{" "}
                      <span className="text-xs text-muted-foreground tabular-nums">
                        niv. {mon.level}
                      </span>
                    </span>
                    {match !== null && (
                      <span
                        className={cn("text-xs", match ? "text-success" : "text-muted-foreground")}
                      >
                        {match ? "Compatible" : "Incompatible"}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </PanelSection>
      )}
    </div>
  );
}
