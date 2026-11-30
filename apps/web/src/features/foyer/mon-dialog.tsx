import {
  BASE_LEVEL,
  FOYER_ABILITIES,
  BUILDING_IDS,
  BUILDINGS,
  REGIONS,
  STAT_KEYS,
  assign,
  abilityOf,
  bestWorkerBuilding,
  evolutionCost,
  evolutionsOf,
  evolve,
  isAway,
  isDay,
  natureOf,
  placedName,
  productionKind,
  productionPlaced,
  type BuildingId,
  isFull,
  typeAffinity,
  unassign,
  restSeconds,
  workerEfficiency,
  uptime,
  workSeconds,
  xpForLevel,
  type ActionResult,
  type Dex,
  type GameState,
  type Species,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@pokedata/ui/components/dialog";
import { cn } from "@pokedata/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import type { CSSProperties } from "react";

import { TypeBadge } from "@/features/pokedex/type-badge";

import { STAT_LABELS } from "./building-panel";
import { EfficiencyPill, MonSprite, StaminaBar } from "./foyer-ui";
import { foyerAbilityNamesOptions } from "./queries";

export type MonTarget = { uid: number } | { speciesId: number };

/** Fiche d'un Pokémon : stats, efficacité à chaque poste, évolutions. */
export function MonDialog({
  target,
  state,
  dex,
  apply,
  onClose,
}: {
  target: MonTarget | null;
  state: GameState;
  dex: Dex;
  apply: (result: ActionResult, success?: string) => boolean;
  onClose: () => void;
}) {
  const mon = target && "uid" in target ? state.mons.find((m) => m.uid === target.uid) : undefined;
  const speciesId = mon?.speciesId ?? (target && "speciesId" in target ? target.speciesId : null);
  const species = speciesId ? dex.get(speciesId) : undefined;

  return (
    <Dialog open={!!species} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {species && (
          <MonDetail species={species} monUid={mon?.uid} state={state} dex={dex} apply={apply} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function MonDetail({
  species,
  monUid,
  state,
  dex,
  apply,
}: {
  species: Species;
  monUid?: number;
  state: GameState;
  dex: Dex;
  apply: (result: ActionResult, success?: string) => boolean;
}) {
  const mon = monUid ? state.mons.find((m) => m.uid === monUid) : undefined;
  const { data: abilityNames = {} } = useQuery(foyerAbilityNamesOptions());
  const level = mon?.level ?? BASE_LEVEL;
  const away = mon ? isAway(state, mon.uid) : false;
  const day = isDay(state.lastTick) ? 1 : 0;
  // Sans individu (fiche du Pokédex), on montre l'espèce au naturel.
  const worker = mon ?? { level, nature: "hardy", abilitySlot: 0 };
  const rate = (target: Species, building: (typeof BUILDINGS)[keyof typeof BUILDINGS]) =>
    workerEfficiency(target, building, worker, day);
  const best = bestWorkerBuilding(species, worker, day);
  const total = STAT_KEYS.reduce((sum, key) => sum + species.stats[key], 0);
  const jobs = BUILDING_IDS.map((id) => ({ id, value: rate(species, BUILDINGS[id]) })).sort(
    (a, b) => b.value - a.value,
  );
  const nature = mon ? natureOf(mon) : null;
  /** Premier exemplaire de ce bâtiment qui a encore un poste libre. */
  const openSpot = (kind: BuildingId) =>
    productionPlaced(state).find((placed) => placed.kind === kind && !isFull(state, placed.id))?.id;
  const ability = mon ? abilityOf(mon, species) : null;
  const abilityEffect = ability ? FOYER_ABILITIES[ability] : undefined;
  const evolutions = evolutionsOf(dex, species.id);
  const previous = species.evolvesFrom ? dex.get(species.evolvesFrom) : undefined;

  return (
    <>
      <DialogHeader className="flex-row items-center">
        <MonSprite speciesId={species.id} shiny={mon?.shiny} className="mr-3 size-20" />
        <div className="flex flex-col gap-1">
          <DialogDescription>
            #{String(species.id).padStart(4, "0")} · {REGIONS[species.generation - 1]}
            {species.legendary && " · légendaire"}
          </DialogDescription>
          <DialogTitle>
            {species.name}
            {mon?.shiny && " ✦"}
          </DialogTitle>
          <div className="flex gap-1">
            {species.types.map((type) => (
              <TypeBadge key={type} identifier={type} />
            ))}
          </div>
        </div>
      </DialogHeader>

      {mon ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-mono text-xs tabular-nums">
            niv. {mon.level} · {mon.xp - xpForLevel(mon.level)} /{" "}
            {xpForLevel(mon.level + 1) - xpForLevel(mon.level)} XP
          </span>
          {away ? (
            <span className="text-muted-foreground">En expédition</span>
          ) : mon.job ? (
            <>
              Au poste : <strong>{placedName(state, mon.job)}</strong>
              {productionKind(state, mon.job) && (
                <EfficiencyPill value={rate(species, BUILDINGS[productionKind(state, mon.job)!])} />
              )}
              <Button
                size="xs"
                variant="ghost"
                onClick={() => apply(unassign(state, mon.uid), `${species.name} quitte son poste.`)}
              >
                Retirer
              </Button>
            </>
          ) : (
            <span className="text-muted-foreground">Sans poste</span>
          )}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {state.caught.includes(species.id) ? "Capturé" : "Pas encore capturé"} · taux de capture{" "}
          <span className="font-mono tabular-nums">{species.captureRate}</span>/255
        </p>
      )}

      {mon && (
        <section className="grid gap-2 sm:grid-cols-2">
          <div className="flex flex-col gap-0.5 rounded-lg bg-muted px-3 py-2 text-sm">
            <span className="label-mono text-muted-foreground">Nature</span>
            <span className="font-medium">{nature?.name}</span>
            <span className="text-xs text-muted-foreground">
              {nature?.plus && nature.minus
                ? `+10 % ${STAT_LABELS[nature.plus]}, −10 % ${STAT_LABELS[nature.minus]}`
                : "Neutre"}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 rounded-lg bg-muted px-3 py-2 text-sm">
            <span className="label-mono text-muted-foreground">
              Talent{mon.abilitySlot === 2 ? " caché" : ""}
            </span>
            <span className="font-medium">
              {ability ? (abilityNames[ability] ?? ability) : "Aucun"}
            </span>
            <span className="text-xs text-muted-foreground">
              {abilityEffect?.description ?? "Sans effet au foyer ; il compte en combat."}
            </span>
          </div>
          {mon.shiny && (
            <p className="text-sm text-chart-2 sm:col-span-2">
              ✦ Chromatique : une capture rare, une chance sur 256.
            </p>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="label-mono text-muted-foreground">
          Stats de base · total <span className="font-mono tabular-nums">{total}</span>
        </h3>
        <dl className="grid grid-cols-[5rem_2.5rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1 text-sm">
          {STAT_KEYS.map((key) => (
            <div key={key} className="contents">
              <dt
                className={cn(
                  "text-muted-foreground",
                  nature?.plus === key && "text-success",
                  nature?.minus === key && "text-destructive",
                )}
              >
                {STAT_LABELS[key]}
                {nature?.plus === key ? " ↑" : nature?.minus === key ? " ↓" : ""}
              </dt>
              <dd className="text-right font-mono tabular-nums">{species.stats[key]}</dd>
              <dd aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full w-(--stat) rounded-full",
                    species.stats[key] >= 100
                      ? "bg-success"
                      : species.stats[key] >= 60
                        ? "bg-chart-2"
                        : "bg-destructive",
                  )}
                  style={
                    { "--stat": `${Math.min(100, species.stats[key] / 1.8)}%` } as CSSProperties
                  }
                />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="text-sm text-muted-foreground">
        Endurance : travaille {Math.round(workSeconds(species, mon) / 60)} min, puis se repose{" "}
        {Math.round(restSeconds(species, mon) / 60)} min, soit{" "}
        {Math.round(uptime(species, mon) * 100)} % du temps au travail.
      </p>
      {mon && <StaminaBar mon={mon} />}

      <section className="flex flex-col gap-2">
        <h3 className="label-mono text-muted-foreground">Efficacité par bâtiment</h3>
        <ul className="flex flex-col gap-1">
          {jobs.map(({ id, value }) => {
            const building = BUILDINGS[id];
            const affinity = typeAffinity(species, building);
            return (
              <li
                key={id}
                className={cn(
                  "flex items-center gap-2 rounded-lg bg-muted px-2 py-1.5 text-sm",
                  id === best.building.id && "ring-1 ring-primary",
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">{building.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {affinity === 1
                      ? "Type principal"
                      : affinity === 0.8
                        ? "Type secondaire"
                        : "Hors type ×0,3"}{" "}
                    · {STAT_LABELS[building.stats[0]]}, {STAT_LABELS[building.stats[1]]}
                  </span>
                </span>
                <EfficiencyPill value={value} />
                {mon && (mon.job ? productionKind(state, mon.job) : undefined) !== id && (
                  <Button
                    size="xs"
                    disabled={away || !openSpot(id)}
                    title={openSpot(id) ? undefined : "Tous les postes sont pris"}
                    onClick={() => {
                      const spot = openSpot(id);
                      if (!spot) return;
                      apply(
                        assign(state, mon.uid, spot),
                        `${species.name} travaille à : ${placedName(state, spot)}.`,
                      );
                    }}
                  >
                    Affecter
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {evolutions.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="label-mono text-muted-foreground">Évolutions</h3>
          {evolutions.map((evolution) => {
            const target = bestWorkerBuilding(evolution, worker, day);
            const cost = evolutionCost(dex, evolution.id);
            return (
              <div
                key={evolution.id}
                className="flex flex-wrap items-center gap-2 rounded-lg bg-muted px-2 py-1.5 text-sm"
              >
                <MonSprite speciesId={evolution.id} className="size-10" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">{evolution.name}</span>
                  <span className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                    {target.building.name} <EfficiencyPill value={target.value} /> contre{" "}
                    <EfficiencyPill value={rate(species, target.building)} />
                  </span>
                </span>
                {mon && (
                  <Button
                    size="xs"
                    disabled={state.resources.candy < cost}
                    onClick={() =>
                      apply(
                        evolve(state, dex, mon.uid, evolution.id),
                        `${species.name} évolue en ${evolution.name} !`,
                      )
                    }
                  >
                    Évoluer · {cost} bonbon{cost > 1 ? "s" : ""}
                  </Button>
                )}
              </div>
            );
          })}
        </section>
      )}

      {previous && <p className="text-sm text-muted-foreground">Évolue de {previous.name}.</p>}
    </>
  );
}
