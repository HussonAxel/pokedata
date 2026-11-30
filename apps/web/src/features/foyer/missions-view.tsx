import {
  KEY_ITEMS,
  RANKS,
  REGIONS,
  canPay,
  deliverMission,
  dropMission,
  missionText,
  openSpecials,
  rankIndex,
  specialTitle,
  type ActionResult,
  type Dex,
  type GameState,
  type Mission,
  type ResourceId,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { cn } from "@pokedata/ui/lib/utils";
import type { CSSProperties } from "react";

import { itemSpriteUrl, spriteUrl } from "@/features/pokedex/sprites";

import { CostList, ResourceIcon } from "./foyer-ui";

type Apply = (result: ActionResult, success?: string) => boolean;

const KIND_LABELS: Record<Mission["kind"], string> = {
  deliver: "Livraison",
  explore: "Secours",
  capture: "Capture",
  guardian: "Défi",
};

function MissionCard({
  mission,
  state,
  dex,
  apply,
}: {
  mission: Mission;
  state: GameState;
  dex: Dex;
  apply: Apply;
}) {
  const keyItem = mission.keyItem ? KEY_ITEMS[mission.keyItem] : undefined;
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-4",
        keyItem && "border-2 border-primary",
      )}
    >
      <div className="flex items-start gap-3">
        <img
          src={spriteUrl(mission.clientId)}
          alt=""
          width={96}
          height={96}
          className="size-16 shrink-0 object-contain"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-2">
            <span className="label-mono text-muted-foreground">{KIND_LABELS[mission.kind]}</span>
            <span className="font-mono text-xs text-muted-foreground">
              {REGIONS[mission.region - 1]}
            </span>
          </span>
          {keyItem && (
            <h3 className="font-heading text-lg font-medium">{specialTitle(keyItem.id)}</h3>
          )}
          <p className="text-sm">{missionText(mission, dex)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">Récompense :</span>
          {keyItem ? (
            <span className="flex items-center gap-1 font-medium">
              <img
                src={itemSpriteUrl(keyItem.sprite)}
                alt=""
                width={30}
                height={30}
                className="size-6 object-contain"
              />
              {keyItem.name}
            </span>
          ) : (
            Object.entries(mission.reward).map(([id, quantity]) => (
              <span key={id} className="flex items-center gap-0.5">
                <ResourceIcon id={id as ResourceId} className="size-5" />
                <span className="font-mono tabular-nums">{quantity}</span>
              </span>
            ))
          )}
          <span className="font-mono text-xs text-muted-foreground">+{mission.points} pts</span>
        </span>
        <span className="flex items-center gap-2">
          {mission.kind === "deliver" && mission.cost && (
            <>
              <CostList cost={mission.cost} state={state} />
              <Button
                size="sm"
                disabled={!canPay(state, mission.cost)}
                onClick={() =>
                  apply(deliverMission(state, dex, mission.id), "Livraison effectuée.")
                }
              >
                Livrer
              </Button>
            </>
          )}
          {mission.kind !== "deliver" && (
            <span className="text-xs text-muted-foreground">
              Se valide pendant les expéditions.
            </span>
          )}
          {!keyItem && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => apply(dropMission(state, dex, mission.id))}
            >
              Retirer
            </Button>
          )}
        </span>
      </div>
    </li>
  );
}

/** Le tableau des missions, le rang de l'équipe de secours et les objets clés. */
export function MissionsView({ state, dex, apply }: { state: GameState; dex: Dex; apply: Apply }) {
  const { points, board, keyItems, log } = state.missions;
  const rank = rankIndex(points);
  const current = RANKS[rank]!;
  const next = RANKS[rank + 1];
  const progress = next ? (points - current.points) / (next.points - current.points) : 1;
  const specials = openSpecials(state);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-5">
        {specials.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="font-heading text-xl font-medium">Missions spéciales</h2>
            <ul className="grid gap-3">
              {specials.map((mission) => (
                <MissionCard
                  key={mission.id}
                  mission={mission}
                  state={state}
                  dex={dex}
                  apply={apply}
                />
              ))}
            </ul>
          </section>
        )}
        <section className="flex flex-col gap-3">
          <h2 className="font-heading text-xl font-medium">Tableau des missions</h2>
          <p className="max-w-prose text-sm text-muted-foreground">
            Des Pokémon déposent leurs demandes ici. Les secours, captures et défis se valident
            pendant les expéditions ; chaque mission fait monter le rang de l'équipe et ouvre de
            nouvelles missions spéciales.
          </p>
          <ul className="grid gap-3">
            {board.map((mission) => (
              <MissionCard
                key={mission.id}
                mission={mission}
                state={state}
                dex={dex}
                apply={apply}
              />
            ))}
          </ul>
        </section>
      </div>

      <aside className="flex flex-col gap-4 rounded-xl border bg-card p-4 lg:self-start">
        <section className="flex flex-col gap-1.5">
          <h3 className="label-mono text-muted-foreground">Équipe de secours</h3>
          <p className="font-heading text-2xl font-medium">Rang {current.name}</p>
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full w-(--rank) rounded-full bg-primary"
              style={{ "--rank": `${progress * 100}%` } as CSSProperties}
            />
          </div>
          <p className="font-mono text-xs text-muted-foreground tabular-nums">
            {points} pts{next ? ` · rang ${next.name} à ${next.points}` : " · rang maximal"}
          </p>
        </section>
        <section className="flex flex-col gap-1.5">
          <h3 className="label-mono text-muted-foreground">Objets clés</h3>
          {keyItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucun pour l'instant. Les missions spéciales en rapportent.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {keyItems.map((id) => {
                const item = KEY_ITEMS[id];
                return (
                  <li
                    key={id}
                    className="flex items-center gap-2 text-sm"
                    title={item?.description}
                  >
                    <img
                      src={itemSpriteUrl(item?.sprite ?? id)}
                      alt=""
                      width={30}
                      height={30}
                      className="size-6 object-contain"
                    />
                    {item?.name ?? id}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        {log.length > 0 && (
          <section className="flex flex-col gap-1.5">
            <h3 className="label-mono text-muted-foreground">Dernières missions</h3>
            <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
              {log.map((line, index) => (
                <li key={index}>{line}</li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}
