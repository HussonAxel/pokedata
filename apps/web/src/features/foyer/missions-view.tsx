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
  type Dex,
  type GameState,
  type Mission,
  type ResourceId,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { Progress } from "@pokedata/ui/components/progress";
import { cn } from "@pokedata/ui/lib/utils";

import { itemSpriteUrl } from "@/features/pokedex/sprites";

import { CostList, MonSprite, ResourceIcon } from "./foyer-ui";
import type { Apply } from "./use-foyer-game";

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
        "flex flex-col gap-3 rounded-3xl bg-card p-5",
        keyItem && "border border-foreground/30",
      )}
    >
      <div className="flex items-start gap-3">
        <MonSprite speciesId={mission.clientId} className="size-18" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-2">
            <span className="caption text-muted-foreground">{KIND_LABELS[mission.kind]}</span>
            <span className="text-xs text-muted-foreground">{REGIONS[mission.region - 1]}</span>
          </span>
          {keyItem && <h3 className="text-lg leading-tight display">{specialTitle(keyItem.id)}</h3>}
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
                <span className="tabular-nums">{quantity}</span>
              </span>
            ))
          )}
          <span className="text-xs text-muted-foreground">+{mission.points} pts</span>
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
            <h2 className="text-xl leading-tight display">Missions spéciales</h2>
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
          <h2 className="text-xl leading-tight display">Tableau des missions</h2>
          <p className="max-w-prose text-sm text-muted-foreground">
            Des Pokémon déposent leurs demandes ici. Les secours, captures et défis se valident
            pendant les expéditions ; chaque mission fait monter le rang de l'équipe et ouvre de
            nouvelles missions spéciales.
          </p>
          <ul className="grid gap-3 xl:grid-cols-2">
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

      <aside className="flex flex-col gap-4 rounded-3xl bg-card p-5 lg:self-start">
        <section className="flex flex-col gap-1.5">
          <h3 className="font-heading text-base font-semibold">Équipe de secours</h3>
          <p className="text-2xl leading-tight display">Rang {current.name}</p>
          <Progress aria-label="Progression du rang" value={progress} max={1} />
          <p className="text-xs text-muted-foreground tabular-nums">
            {points} pts{next ? ` · rang ${next.name} à ${next.points}` : " · rang maximal"}
          </p>
        </section>
        <section className="flex flex-col gap-1.5">
          <h3 className="font-heading text-base font-semibold">Objets clés</h3>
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
            <h3 className="font-heading text-base font-semibold">Dernières missions</h3>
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
