import {
  CISTERN_CAPACITY,
  CROPS,
  CROP_IDS,
  GARDEN_LEVEL_BONUS,
  IRRIGATION_RANGE,
  RESOURCES,
  ROTATION_BONUS,
  TYPE_NAMES,
  RESERVE_MINUTES,
  waterReserve,
  assign,
  cisternCapacity,
  gardenerOf,
  gardenStatus,
  gardenYield,
  gardeningBonus,
  harvest,
  irrigate,
  isAway,
  levelOf,
  nearbyWaterworks,
  placedById,
  placedName,
  rainRate,
  sow,
  setWorkPlan,
  storageCap,
  transferWater,
  unassign,
  upgradeProblem,
  waterFor,
  weatherAt,
  type CropId,
  type Dex,
  type GameState,
  type Irrigation,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import { Progress } from "@pokedata/ui/components/progress";
import { Switch } from "@pokedata/ui/components/switch";
import { ToggleGroup, ToggleGroupItem } from "@pokedata/ui/components/toggle-group";
import { cn } from "@pokedata/ui/lib/utils";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronRight,
  Droplets,
  Lock,
  Plus,
  Repeat2,
  ShoppingBasket,
  Sprout,
  X,
} from "lucide-react";
import { useState } from "react";

import { foyerAsset } from "./assets";
import { BuildingActions } from "./building-panel";
import {
  MonSprite,
  PanelSection,
  ResourceIcon,
  StaminaBar,
  formatAmount,
  formatBonus,
} from "./foyer-ui";
import { farmingSprite, propPath } from "./scene/art";
import type { Apply } from "./use-foyer-game";

type Props = { state: GameState; dex: Dex; apply: Apply; onOpen: (id: string) => void };
type Detail = Props & {
  id: string;
  onDemolish: (id: string) => void;
  onSelectMon: (uid: number) => void;
};

const statusText = {
  empty: "À semer",
  ready: "Récolte prête",
  full: "Réserve pleine",
  dry: "Manque d’eau",
  rain: "Sous la pluie",
  stock: "Eau du foyer",
  tank: "Sur citerne",
};

function FieldImage({ state, id, className }: { state: GameState; id: string; className: string }) {
  return (
    <img
      alt=""
      className={cn("shrink-0 object-contain", className)}
      src={foyerAsset(propPath(farmingSprite(state, id)))}
    />
  );
}

function plotInfo(state: GameState, dex: Dex, id: string) {
  const bed = state.gardens[id]!;
  const status = gardenStatus(state, id);
  const gardener = gardenerOf(state, id);
  const species = gardener && dex.get(gardener.speciesId);
  const bonus =
    gardener && species && !gardener.resting && bed.crop
      ? gardeningBonus(state, bed.crop, gardener, species)
      : 0;
  const seconds = bed.crop
    ? Math.ceil((CROPS[bed.crop].minutes * 60 * (1 - bed.growth)) / (1 + bonus))
    : 0;
  const time = seconds >= 60 ? `≈ ${Math.ceil(seconds / 60)} min` : `${seconds} s`;
  return { status, gardener, bonus, time: status === "dry" || !seconds ? null : time } as const;
}

function FieldRow({
  state,
  dex,
  id,
  onOpen,
}: Pick<Props, "state" | "dex" | "onOpen"> & { id: string }) {
  const bed = state.gardens[id];
  const info = bed && plotInfo(state, dex, id);
  const capacity = cisternCapacity(state, id);
  const stock = state.cisterns[id] ?? 0;
  const crop = bed?.crop && CROPS[bed.crop];
  return (
    <li>
      <button
        type="button"
        className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onOpen(id)}
      >
        <FieldImage state={state} id={id} className="size-14" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center justify-between gap-1 text-sm font-medium">
            <span className="truncate">{crop ? crop.name : placedName(state, id)}</span>
            <span className="text-xs tabular-nums">
              {bed
                ? (info?.time ??
                  (info?.status === "ready" ? (
                    <ShoppingBasket aria-hidden="true" className="size-4 text-success" />
                  ) : null))
                : `${Math.floor(stock)}/${capacity}`}
            </span>
          </span>
          <Progress
            aria-label={bed ? "Croissance" : "Eau stockée"}
            value={bed ? 100 * bed.growth : (100 * stock) / capacity}
            tone={
              info?.status === "dry" ? "warning" : info?.status === "ready" ? "success" : "default"
            }
          />
          <span
            className={cn(
              "truncate text-xs text-muted-foreground",
              info?.status === "dry" && "text-destructive",
            )}
          >
            {info
              ? [
                  statusText[info.status],
                  info.gardener ? dex.get(info.gardener.speciesId)?.name : crop && "À la main",
                ]
                  .filter(Boolean)
                  .join(" · ")
              : servedText(state, id)}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </li>
  );
}

function servedText(state: GameState, id: string) {
  const count = nearbyWaterworks(state, placedById(state, id)!).length;
  return count ? `${count} potager${count > 1 ? "s" : ""} à portée` : "Aucun potager à portée";
}

/** Un seul accès à tous les potagers, même hors du cadre de la caméra. */
export function FarmingPanel({
  state,
  dex,
  onOpen,
  onBuild,
  onForecast,
  apply,
}: Props & { onBuild: () => void; onForecast: () => void }) {
  const plots = Object.keys(state.gardens);
  const tanks = Object.keys(state.cisterns);
  const ready = plots.filter((id) => gardenStatus(state, id) === "ready").length;
  const rain = rainRate(weatherAt(state.lastTick).id);
  const total = Object.values(state.cisterns).reduce((a, b) => a + b, 0);
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1 pr-9">
        <h2 className="text-2xl leading-tight display">Cultures</h2>
        <p className="text-sm text-muted-foreground">
          {ready
            ? `${ready} récolte${ready > 1 ? "s prêtes" : " prête"} à ramasser.`
            : "Chaque potager accueille un jardinier."}
        </p>
      </header>
      {plots.length === 0 && (
        <div className="flex items-center gap-4">
          <img src={foyerAsset("garden/berry-ripe.webp")} alt="" className="w-24" />
          <p className="text-sm">
            Commence par un fraisier. Il donne 12 baies en 3 minutes avec 4 unités d’eau.
          </p>
        </div>
      )}
      <Button onClick={onBuild}>
        <Plus aria-hidden="true" data-icon="inline-start" />
        Construire au jardin
      </Button>
      {plots.length > 0 && (
        <PanelSection
          title="Potagers"
          aside={`${plots.filter((id) => gardenerOf(state, id)).length}/${plots.length} avec jardinier`}
        >
          <ul className="-mx-2 flex flex-col">
            {plots.map((id) => (
              <FieldRow key={id} {...{ state, dex, id, onOpen }} />
            ))}
          </ul>
        </PanelSection>
      )}
      <PanelSection
        title="Eau de pluie"
        aside={tanks.length > 0 && `${formatAmount(total)} en citerne`}
      >
        {plots.length > 0 && (
          <label className="flex min-h-10 items-center justify-between gap-3 text-sm font-medium">
            Arroser uniquement avec la pluie et les citernes
            <Switch
              checked={state.protectWater}
              onCheckedChange={(value) => apply(setWorkPlan(state, state.pace, value))}
            />
          </label>
        )}
        {tanks.length > 0 && (
          <ul className="-mx-2 flex flex-col">
            {tanks.map((id) => (
              <FieldRow key={id} {...{ state, dex, id, onOpen }} />
            ))}
          </ul>
        )}
        <p className="text-sm text-muted-foreground">
          {rain
            ? `La pluie arrose gratuitement et remplit chaque citerne de ${rain} unités par minute.`
            : `Les citernes arrosent les potagers à ${IRRIGATION_RANGE} cases ou moins avant de puiser dans la réserve.`}
        </p>
        <Button variant="outline" onClick={onForecast}>
          <Droplets aria-hidden="true" data-icon="inline-start" />
          Prévoir les besoins en eau
        </Button>
      </PanelSection>
    </div>
  );
}

const watering: Record<Irrigation, { name: string; note: string }> = {
  rain: {
    name: "Pluie",
    note: "Uniquement la pluie et les citernes à portée. Sans eau, la pousse attend.",
  },
  safe: {
    name: "Économe",
    note: `L’arrosage garde de quoi boire ${RESERVE_MINUTES} min pour les habitants.`,
  },
  open: {
    name: "Libre",
    note: "Une fois les habitants servis et les citernes vides, l’arrosage peut vider la réserve.",
  },
};

function Seeds({ state, id, apply }: Pick<Detail, "state" | "id" | "apply">) {
  const bed = state.gardens[id]!;
  return (
    <PanelSection
      title={bed.crop ? "Rotation des cultures" : "Que veux-tu semer ?"}
      aside={bed.crop && state.rank > 1 && formatBonus(ROTATION_BONUS) + " en alternance"}
    >
      {bed.crop && (
        <p className="text-xs text-muted-foreground">
          {state.rank === 1
            ? "Au palier 2, tu pourras alterner deux cultures pour récolter davantage."
            : bed.alternate
              ? `Après la récolte, le potager alternera entre les deux cultures. Choisis à nouveau « ${CROPS[bed.crop].name} » pour arrêter.`
              : "Choisis une deuxième semence à alterner avec la première. La pousse en cours est conservée."}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-2">
        {CROP_IDS.map((key) => {
          const crop = CROPS[key];
          const locked = state.rank < crop.rank;
          const current = bed.crop === key;
          const next = bed.alternate === key;
          const selected = bed.crop ? next || (current && !bed.alternate) : false;
          return (
            <li key={key}>
              <button
                type="button"
                aria-pressed={selected}
                disabled={locked}
                onClick={() => {
                  const message = !bed.crop
                    ? `${crop.name} en terre.`
                    : current
                      ? "Rotation arrêtée."
                      : `Prochaine culture en alternance · ${crop.name}`;
                  apply(sow(state, id, key), message);
                }}
                className="flex h-full w-full items-center gap-2 rounded-2xl bg-muted/60 p-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-1 aria-pressed:ring-foreground"
              >
                <img
                  className={cn(
                    "size-10 shrink-0 object-contain",
                    locked && "opacity-50 grayscale",
                  )}
                  alt=""
                  src={foyerAsset(`garden/${key}.webp`)}
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm leading-tight font-medium">{crop.name}</span>
                  {locked ? (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Lock className="size-3" aria-hidden="true" />
                      Palier {crop.rank}
                    </span>
                  ) : (
                    <>
                      <span className="flex flex-wrap items-center gap-1 text-xs tabular-nums">
                        <ResourceIcon id={crop.product} className="size-4" />
                        <span className="sr-only">{RESOURCES[crop.product].name}</span>
                        {crop.yield} · {crop.minutes} min
                      </span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        {current ? (
                          <>
                            <Sprout className="size-3.5" aria-hidden="true" />
                            En terre
                          </>
                        ) : next ? (
                          <>
                            <Repeat2 className="size-3.5" aria-hidden="true" />
                            Ensuite
                          </>
                        ) : (
                          <>
                            <Droplets className="size-3.5" aria-hidden="true" />
                            {crop.water} eau
                          </>
                        )}
                      </span>
                    </>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </PanelSection>
  );
}

/** Les habitants disponibles passent avant ceux qui quitteraient un autre poste. */
function Gardener({ state, id, dex, apply, onSelectMon, crop }: Detail & { crop: CropId }) {
  const [all, setAll] = useState(false);
  const current = gardenerOf(state, id);
  const candidates = state.mons
    .flatMap((mon) => {
      const species = dex.get(mon.speciesId);
      if (!species || mon.boxed || isAway(state, mon.uid) || (current && current.uid !== mon.uid))
        return [];
      return [{ mon, species, bonus: gardeningBonus(state, crop, mon, species) }];
    })
    .sort((a, b) => Number(!!a.mon.job) - Number(!!b.mon.job) || b.bonus - a.bonus);
  return (
    <PanelSection
      title="Jardinier"
      aside={CROPS[crop].types.map((type) => TYPE_NAMES[type]).join(" · ")}
    >
      <p className="text-xs text-muted-foreground">
        {current
          ? "Récolte et semis automatiques, même en ton absence."
          : "La culture pousse seule. Un jardinier accélère la pousse, récolte et ressème."}
      </p>
      <ul className="flex flex-col gap-1">
        {candidates.slice(0, all ? undefined : 3).map(({ mon, species, bonus }) => (
          <li key={mon.uid} className="flex items-center gap-2">
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => onSelectMon(mon.uid)}
            >
              <MonSprite speciesId={mon.speciesId} shiny={mon.shiny} className="size-10" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-sm font-medium">{species.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {current
                    ? mon.resting
                      ? "En pause"
                      : "Au potager"
                    : mon.job
                      ? `Quitte ${placedName(state, mon.job)}`
                      : "Disponible"}{" "}
                  · {formatBonus(bonus)}
                </span>
                {current && <StaminaBar mon={mon} />}
              </span>
            </button>
            {current ? (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Retirer le jardinier"
                onClick={() => apply(unassign(state, mon.uid))}
              >
                <X aria-hidden="true" />
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                aria-label={`Affecter ${species.name}`}
                onClick={() =>
                  apply(assign(state, mon.uid, id), `${species.name} s’occupe du potager.`)
                }
              >
                Affecter
              </Button>
            )}
          </li>
        ))}
      </ul>
      {!candidates.length && <p className="text-sm">Aucun habitant disponible.</p>}
      {candidates.length > 3 && (
        <Button variant="ghost" size="sm" onClick={() => setAll(!all)}>
          {all ? "Réduire" : `Voir les ${candidates.length} habitants`}
        </Button>
      )}
    </PanelSection>
  );
}

function IrrigationPanel({ id, state, apply, onOpen }: Detail) {
  const bed = state.gardens[id]!;
  const tanks = nearbyWaterworks(state, placedById(state, id)!);
  const weather = weatherAt(state.lastTick);
  const need = bed.crop ? waterFor(bed.crop, weather.id) * (1 - bed.growth) : 0;
  return (
    <PanelSection title="Arrosage" aside={bed.crop && `${Math.ceil(need)} d’eau à fournir`}>
      <ToggleGroup
        size="sm"
        variant="segment"
        aria-label="Arrosage"
        disabled={state.protectWater}
        value={[bed.irrigation]}
        onValueChange={([next]) => next && apply(irrigate(state, id, next as Irrigation))}
      >
        {(["rain", "safe", "open"] as const).map((mode) => (
          <ToggleGroupItem key={mode} value={mode}>
            {watering[mode].name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {state.protectWater ? (
        <>
          <p className="text-xs text-muted-foreground">
            Le foyer réserve son eau aux habitants. Tous les potagers utilisent seulement la pluie
            et les citernes.
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => apply(setWorkPlan(state, state.pace, false))}
          >
            Rétablir les consignes des potagers
          </Button>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          {watering[bed.irrigation].note}
          {bed.irrigation === "safe" && ` Seuil actuel · ${waterReserve(state)} unités d’eau.`}
        </p>
      )}
      {tanks.length ? (
        tanks.map((tank) => (
          <Button key={tank.id} size="sm" variant="outline" onClick={() => onOpen(tank.id)}>
            {placedName(state, tank.id)} · {formatAmount(state.cisterns[tank.id]!)} eau
            <ChevronRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        ))
      ) : (
        <p className="text-xs text-muted-foreground">
          Aucune citerne à {IRRIGATION_RANGE} cases ou moins.
        </p>
      )}
    </PanelSection>
  );
}

function Tank({ state, id, dex, apply, onOpen }: Detail) {
  const stock = state.cisterns[id]!;
  const capacity = cisternCapacity(state, id);
  const gardens = nearbyWaterworks(state, placedById(state, id)!);
  const fill = Math.floor(Math.min(50, state.resources.water, capacity - stock));
  const drain = Math.max(
    0,
    Math.floor(Math.min(50, stock, storageCap(state, "water") - state.resources.water)),
  );
  return (
    <>
      <Progress aria-label="Eau de la citerne" value={stock} max={capacity} />
      <p className="text-sm">
        La pluie apporte {rainRate("rain")} unités d’eau par minute et l’orage {rainRate("storm")}.
        Le potager utilise d’abord la citerne la plus proche.
      </p>
      <PanelSection title="Transvaser" aside={`${formatAmount(state.resources.water)} au foyer`}>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={fill < 1}
            onClick={() =>
              apply(transferWater(state, id, "fill"), `${fill} unités d’eau mises à l’abri.`)
            }
          >
            <ArrowDownToLine data-icon="inline-start" aria-hidden="true" />
            Remplir · {fill}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={drain < 1}
            onClick={() =>
              apply(transferWater(state, id, "drain"), `${drain} unités d’eau rendues au foyer.`)
            }
          >
            <ArrowUpFromLine data-icon="inline-start" aria-hidden="true" />
            Au foyer · {drain}
          </Button>
        </div>
      </PanelSection>
      <PanelSection title="Potagers à portée" aside={`${IRRIGATION_RANGE} cases`}>
        {gardens.length ? (
          <ul className="-mx-2">
            {gardens.map((plot) => (
              <FieldRow key={plot.id} {...{ state, dex, onOpen }} id={plot.id} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Rapproche la citerne ou place un potager dans la zone indiquée.
          </p>
        )}
      </PanelSection>
    </>
  );
}

export function FarmingDetail(props: Detail) {
  const { state, id, dex, apply, onDemolish } = props;
  const bed = state.gardens[id];
  const crop = bed?.crop && CROPS[bed.crop];
  const info = bed && plotInfo(state, dex, id);
  const quantity = gardenYield(state, id);
  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3 pr-7">
        <FieldImage state={state} id={id} className="w-20" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-xs text-muted-foreground">
            {placedName(state, id)} · Niveau {levelOf(state, id)}
          </p>
          <h2 className="text-2xl leading-tight display">
            {bed
              ? crop
                ? crop.name
                : "Terre à semer"
              : `${Math.floor(state.cisterns[id]!)}/${cisternCapacity(state, id)} eau`}
          </h2>
          {info && (
            <p className={cn("text-sm", info.status === "dry" && "text-destructive")}>
              {statusText[info.status]} {info.time && `· ${info.time}`}
            </p>
          )}
        </div>
      </header>
      {bed && crop && (
        <>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1 text-sm tabular-nums">
              <span className="flex items-center gap-1">
                <ResourceIcon id={crop.product} />
                {quantity} {RESOURCES[crop.product].name.toLowerCase()}{" "}
                {bed.rotated && "· rotation"}
              </span>
              <span>{Math.floor(100 * bed.growth)} %</span>
            </div>
            <Progress
              aria-label="Croissance"
              value={bed.growth * 100}
              tone={bed.growth === 1 ? "success" : "default"}
            />
            {bed.growth === 1 && (
              <Button
                disabled={info?.status === "full"}
                onClick={() =>
                  apply(
                    harvest(state, id),
                    `+${quantity} ${RESOURCES[crop.product].name.toLowerCase()} · semis renouvelé.`,
                  )
                }
              >
                <ShoppingBasket data-icon="inline-start" aria-hidden="true" />
                {info?.status === "full"
                  ? "Libère de la place pour la récolte"
                  : "Récolter et ressemer"}
              </Button>
            )}
          </div>
        </>
      )}
      {bed ? (
        <>
          {bed.crop && <Gardener {...props} crop={bed.crop} />}
          {bed.crop && <IrrigationPanel {...props} />}
          <Seeds {...props} />
          {!bed.crop && <IrrigationPanel {...props} />}
        </>
      ) : (
        <Tank {...props} />
      )}
      <BuildingActions
        {...{ id, state, apply, onDemolish }}
        problem={upgradeProblem(state, id)}
        gain={
          bed
            ? `${formatBonus(GARDEN_LEVEL_BONUS)} du rendement de base`
            : `+${CISTERN_CAPACITY} unités d’eau`
        }
      />
    </div>
  );
}
