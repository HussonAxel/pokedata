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
  type ActionResult,
  type Dex,
  type GameState,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { cn } from "@pokedata/ui/lib/utils";
import type { CSSProperties } from "react";

import { MonSprite } from "./foyer-ui";

type Apply = (result: ActionResult, success?: string) => boolean;

const EGG_SPRITE =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/egg.png";

const minutes = (seconds: number) => Math.max(1, Math.ceil(seconds / 60));

function Progress({ value, className }: { value: number; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("h-1.5 overflow-hidden rounded-full bg-muted", className)}
    >
      <div
        className="h-full w-(--fill) rounded-full bg-primary transition-all"
        style={{ "--fill": `${Math.min(1, Math.max(0, value)) * 100}%` } as CSSProperties}
      />
    </div>
  );
}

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
    <section className="flex flex-col gap-4" aria-labelledby="daycare-title">
      <header className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3 pr-8">
          <h2 id="daycare-title" className="font-heading text-2xl font-medium">
            Pension
          </h2>
          <span className="font-mono text-sm text-muted-foreground tabular-nums">
            {residents.length}/2 · {eggs.length}/{MAX_EGGS} œufs
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          Deux Pokémon d'un même groupe d'œufs, ou un Pokémon et Métamorph, pondent un œuf toutes
          les {EGG_SECONDS / 60} minutes. Il éclot {HATCH_SECONDS / 60} minutes plus tard en la
          forme de base de la lignée, avec la nature d'un parent une fois sur deux.
        </p>
      </header>

      <div className="flex flex-col gap-1.5">
        <h3 className="label-mono text-muted-foreground">En pension</h3>
        {residents.length === 0 && (
          <p className="text-sm text-muted-foreground">Personne pour l'instant.</p>
        )}
        {residents.map((mon) => {
          const species = dex.get(mon.speciesId);
          return (
            <div key={mon.uid} className="flex items-center gap-2 rounded-lg bg-muted px-2 py-1">
              <MonSprite speciesId={mon.speciesId} shiny={mon.shiny} className="size-10" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {species?.name}{" "}
                <span className="font-mono text-xs text-muted-foreground">niv. {mon.level}</span>
              </span>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => apply(withdrawParent(state, mon.uid))}
              >
                Reprendre
              </Button>
            </div>
          );
        })}
        {residents.length === 2 && (
          <div className="flex flex-col gap-1 text-sm">
            {compatible ? (
              <>
                <span className="text-success">Ils s'entendent bien.</span>
                {eggs.length < MAX_EGGS ? (
                  <>
                    <Progress value={progress / EGG_SECONDS} />
                    <span className="text-xs text-muted-foreground">
                      Prochain œuf dans {minutes(EGG_SECONDS - progress)} min.
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    La Pension est pleine : fais éclore un œuf pour qu'ils en pondent un autre.
                  </span>
                )}
              </>
            ) : (
              <span className="text-destructive">
                Ils s'ignorent : pas de groupe d'œufs en commun.
              </span>
            )}
          </div>
        )}
      </div>

      {eggs.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="label-mono text-muted-foreground">Œufs</h3>
          {eggs.map((egg) => (
            <div key={egg.id} className="flex items-center gap-2 rounded-lg border px-2 py-1">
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
                <Progress value={1 - egg.hatch / HATCH_SECONDS} />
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
        </div>
      )}

      {residents.length < 2 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="label-mono text-muted-foreground">
            {partner ? `Un partenaire pour ${partner.name}` : "Confier un Pokémon"}
          </h3>
          {candidates.map(({ mon, species }) => {
            const match = partner ? canBreed(partner, species) : null;
            return (
              <button
                key={mon.uid}
                type="button"
                onClick={() => apply(depositParent(state, dex, mon.uid))}
                className="flex items-center gap-2 rounded-lg border border-dashed px-2 py-1 text-left hover:border-primary"
              >
                <MonSprite speciesId={species.id} shiny={mon.shiny} className="size-10" />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {species.name}{" "}
                  <span className="font-mono text-xs text-muted-foreground">niv. {mon.level}</span>
                </span>
                {match !== null && (
                  <span className={cn("text-xs", match ? "text-success" : "text-muted-foreground")}>
                    {match ? "Compatible" : "Incompatible"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
