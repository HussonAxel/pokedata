import {
  BUILDINGS,
  NEED_MAX,
  NEED_NAMES,
  PACES,
  PACE_IDS,
  alertsOf,
  averageMood,
  bedsOf,
  bedsTaken,
  buildingStatus,
  canRankUp,
  claimRank,
  comfortOf,
  eventOf,
  forecast,
  goalReached,
  isDay,
  levelOf,
  moodOf,
  nextWeekStart,
  placedName,
  productionKind,
  productionPlaced,
  productionRate,
  rankOf,
  rumorsOf,
  servedBuildings,
  setPace,
  slotsForLevel,
  type Alert,
  type AlertTarget,
  type BuildingStatus,
  type ColonyPlan,
  type Dex,
  type GameState,
  type Gains,
  type NeedId,
  type PaceId,
  type WeatherId,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { ToggleGroup, ToggleGroupItem } from "@pokedata/ui/components/toggle-group";
import { cn } from "@pokedata/ui/lib/utils";
import { ChevronRight, Circle, CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";

import {
  BuildingPicture,
  CostList,
  Gauge,
  MonSprite,
  PanelSection,
  ResourceIcon,
} from "./foyer-ui";
import type { Apply } from "./use-foyer-game";

import { foyerAsset } from "./assets";

/** Pictogramme de la météo ; un ciel dégagé montre la lune, la nuit. */
export function WeatherIcon({
  id,
  time,
  className,
}: {
  id: WeatherId;
  time: number;
  className?: string;
}) {
  const symbol = id === "sunny" && !isDay(time) ? "moon" : id;
  return <img alt="" src={foyerAsset(`garden/weather-${symbol}.webp`)} className={className} />;
}

const STATUS_LABELS: Record<Exclude<BuildingStatus, "working">, string> = {
  paused: "À l'arrêt",
  empty: "Vide",
  full: "Réserve pleine",
  starved: "À court",
  resting: "En pause",
};

const hour = new Intl.DateTimeFormat("fr-FR", { hour: "numeric" });
const weekday = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

const ALERT_ICONS = { danger: CircleAlert, warning: TriangleAlert, info: Info } as const;

function AlertRow({ alert, onOpen }: { alert: Alert; onOpen: (target: AlertTarget) => void }) {
  const Icon = ALERT_ICONS[alert.level];
  const { target } = alert;
  return (
    <li>
      <button
        type="button"
        disabled={!target}
        onClick={() => target && onOpen(target)}
        className="flex w-full items-start gap-2.5 rounded-2xl px-2.5 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon
          aria-hidden="true"
          className={cn(
            "mt-0.5 size-4.5 shrink-0",
            alert.level === "danger"
              ? "text-destructive"
              : alert.level === "warning"
                ? "text-chart-2"
                : "text-muted-foreground",
          )}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-medium">{alert.title}</span>
          <span className="text-xs text-muted-foreground">{alert.detail}</span>
        </span>
        {target && (
          <ChevronRight aria-hidden="true" className="mt-0.5 size-4 text-muted-foreground" />
        )}
      </button>
    </li>
  );
}

/** Moyenne de chaque besoin sur tous les habitants : ce qui manque au foyer entier. */
function averageNeeds(state: GameState, dex: Dex, plan: ColonyPlan) {
  const totals: Record<NeedId, number> = { food: 0, water: 0, bed: 0, leisure: 0, setting: 0 };
  for (const mon of plan.residents) {
    for (const need of comfortOf(state, dex, mon, plan).needs) totals[need.id] += need.value;
  }
  const count = Math.max(1, plan.residents.length);
  return (Object.keys(totals) as NeedId[]).map((id) => ({ id, value: totals[id] / count }));
}

const perMinute = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** Chaque bâtiment de production : son équipe, ce qu'il donne, et ce qui le bloque. */
function BuildingList({
  state,
  dex,
  onOpen,
}: {
  state: GameState;
  dex: Dex;
  onOpen: (target: AlertTarget) => void;
}) {
  const served = servedBuildings(state);
  return (
    <ul className="-mx-2.5 flex flex-col">
      {productionPlaced(state).map(({ id, kind }) => {
        const status = buildingStatus(state, id);
        const { produces } = BUILDINGS[productionKind(state, id)!];
        const workers = state.mons.filter((mon) => mon.job === id).length;
        return (
          <li key={id}>
            <button
              type="button"
              onClick={() => onOpen({ kind: "building", id })}
              className="flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BuildingPicture kind={kind} level={levelOf(state, id)} className="size-9" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{placedName(state, id)}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {workers}/{slotsForLevel(levelOf(state, id))} au travail
                </span>
              </span>
              {status === "working" ? (
                <span className="flex items-center gap-1 text-sm tabular-nums">
                  {perMinute.format(productionRate(state, dex, id, served) * 60)}/min
                  <ResourceIcon id={produces} className="size-5" />
                </span>
              ) : (
                <span
                  className={cn(
                    "text-xs",
                    status === "starved" ? "text-destructive" : "text-muted-foreground",
                  )}
                >
                  {STATUS_LABELS[status]}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** La vie du foyer d'un coup d'œil : humeur, ce qui presse, le prochain palier, le temps. */
export function OverviewPanel({
  state,
  dex,
  plan,
  rates,
  apply,
  onOpen,
}: {
  state: GameState;
  dex: Dex;
  plan: ColonyPlan;
  rates: Gains;
  apply: Apply;
  onOpen: (target: AlertTarget) => void;
}) {
  const mood = averageMood(state);
  const level = moodOf(mood);
  const alerts = alertsOf(state, dex, rates, plan);
  const rank = rankOf(state);
  const pace = PACES[state.pace];
  const slots = forecast(state.lastTick, 5);
  const event = eventOf(state);
  const rumors = rumorsOf(state, dex);
  const speed = Math.round((level.speed - 1) * 100);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-col">
            <h2 className="caption text-muted-foreground">Humeur du foyer</h2>
            <p className="text-3xl leading-tight display">
              {level.name} <span className="tabular-nums">{Math.round(mood)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpen({ kind: "roster" })}
            className="flex flex-col items-end rounded-2xl px-2 py-1 text-right outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="text-lg leading-tight display tabular-nums">
              {bedsTaken(state)}/{bedsOf(state)}
            </span>
            <span className="text-xs text-muted-foreground">lits occupés</span>
          </button>
        </div>
        <p className="text-sm text-muted-foreground">
          {speed === 0
            ? "On travaille à une vitesse normale. À partir de 55 d'humeur, tout le monde accélère."
            : speed > 0
              ? `De bonne humeur, on travaille ${speed} % plus vite.`
              : `Le moral est bas : on travaille ${-speed} % moins vite.`}
        </p>
        <div className="flex flex-col gap-2">
          {averageNeeds(state, dex, plan).map(({ id, value }) => (
            <Gauge key={id} label={NEED_NAMES[id]} value={value} max={NEED_MAX[id]} />
          ))}
        </div>
      </section>

      {alerts.length > 0 && (
        <PanelSection title="À surveiller" aside={alerts.length}>
          <ul className="-mx-2.5 flex flex-col">
            {alerts.slice(0, 6).map((alert) => (
              <AlertRow key={alert.id} alert={alert} onOpen={onOpen} />
            ))}
          </ul>
        </PanelSection>
      )}

      {rank.goals.length > 0 && (
        <PanelSection title="Prochain palier" aside={`Palier ${rank.rank} : ${rank.name}`}>
          <ul className="flex flex-col gap-2">
            {rank.goals.map((goal) => {
              const done = goalReached(state, goal);
              const Icon = done ? CircleCheck : Circle;
              return (
                <li key={goal.id} className="flex items-center gap-2.5 text-sm">
                  <Icon
                    aria-hidden="true"
                    className={cn("size-4.5", done ? "text-success" : "text-muted-foreground")}
                  />
                  <span className={cn("flex-1", done && "text-muted-foreground")}>
                    {goal.label}
                    {done && <span className="sr-only"> : atteint</span>}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {Math.min(goal.target, Math.floor(goal.value(state)))}/{goal.target}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            Récompense
            <CostList cost={rank.reward} />
          </div>
          {canRankUp(state) && (
            <Button
              onClick={() => {
                const result = claimRank(state);
                apply(
                  result,
                  result.ok ? `Le foyer devient : ${rankOf(result.state).name} !` : undefined,
                );
              }}
            >
              Passer au palier suivant
            </Button>
          )}
        </PanelSection>
      )}

      <PanelSection title="Bâtiments">
        <BuildingList state={state} dex={dex} onOpen={onOpen} />
      </PanelSection>

      <PanelSection title="Rythme de travail">
        <ToggleGroup
          aria-label="Rythme de travail"
          variant="segment"
          size="sm"
          value={[state.pace]}
          onValueChange={([next]) => next && apply(setPace(state, next as PaceId))}
        >
          {PACE_IDS.map((id) => (
            <ToggleGroupItem key={id} value={id}>
              {PACES[id].name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="text-xs text-muted-foreground">{pace.effect}</p>
      </PanelSection>

      <PanelSection title="Météo">
        <p className="text-sm">
          <strong>{slots[0]!.weather.name}</strong> jusqu'à {hour.format(slots[0]!.to)}.{" "}
          <span className="text-muted-foreground">{slots[0]!.weather.effect}</span>
        </p>
        <ol className="grid grid-cols-4 gap-1.5">
          {slots.slice(1).map(({ weather, from }) => (
            <li
              key={from}
              title={weather.effect}
              className="flex flex-col items-center gap-1 rounded-2xl bg-muted/60 px-1 py-2 text-center"
            >
              <span className="text-xs text-muted-foreground tabular-nums">
                {hour.format(from)}
              </span>
              <WeatherIcon id={weather.id} time={from} className="size-8" />
              <span className="text-xs">{weather.name}</span>
            </li>
          ))}
        </ol>
      </PanelSection>

      <PanelSection
        title="Cette semaine"
        aside={`jusqu'au ${weekday.format(nextWeekStart(state.lastTick))}`}
      >
        <p className="text-sm">
          <strong>{event.name}</strong>.{" "}
          <span className="text-muted-foreground">{event.description}</span>
        </p>
        {rumors.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
            {rumors.map((rumor) => (
              <li key={rumor.species.id} className="flex items-center gap-2">
                <MonSprite speciesId={rumor.species.id} className="size-8" />
                {rumor.text}
              </li>
            ))}
          </ul>
        )}
      </PanelSection>
    </div>
  );
}
