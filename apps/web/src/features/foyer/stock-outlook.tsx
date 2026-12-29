import {
  OFFLINE_CAP_SECONDS,
  PACES,
  PACE_IDS,
  RESOURCES,
  RESOURCE_IDS,
  capacityOf,
  isStored,
  setWorkPlan,
  stockOutlook,
  weatherAt,
  type Dex,
  type GameState,
  type PaceId,
  type ResourceId,
} from "@pokedata/game";
import { Button } from "@pokedata/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@pokedata/ui/components/dialog";
import { Switch } from "@pokedata/ui/components/switch";
import { ToggleGroup, ToggleGroupItem } from "@pokedata/ui/components/toggle-group";
import { cn } from "@pokedata/ui/lib/utils";
import { CircleCheck, RefreshCw, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";

import { ResourceIcon, formatAmount } from "./foyer-ui";
import { WeatherIcon } from "./overview-panel";
import type { Apply } from "./use-foyer-game";

const HOUR = 3600_000;
const HOURS = OFFLINE_CAP_SECONDS / 3600;
const clock = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const signed = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});
type Projection = ReturnType<typeof stockOutlook>;

/** Courbe calculée à chaque pas du moteur. Les repères horaires se lisent aussi au clavier. */
function StockChart({
  resource,
  projection,
  baseline,
}: {
  resource: ResourceId;
  projection: Projection;
  baseline?: Projection;
}) {
  const { samples } = projection;
  const [offset, setOffset] = useState(HOURS);
  const from = samples[0]!.time;
  const peak = Math.max(
    1,
    ...samples.map((s) => s.stocks[resource]),
    ...(baseline?.samples.map((s) => s.stocks[resource]) ?? []),
  );
  const top = Math.ceil(peak / 10) * 10;
  const x = (time: number) => ((time - from) / (HOURS * HOUR)) * 600;
  const y = (stock: number) => 136 - (126 * stock) / top;
  const line = (p: Projection) =>
    p.samples.map(({ time, stocks }) => `${x(time)},${y(stocks[resource])}`).join(" ");
  const points = line(projection);
  const selected = samples.find((s) => s.time >= from + offset * HOUR) ?? samples.at(-1)!;
  const times = Array.from({ length: 5 }, (_, i) => from + i * HOUR * 2);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline justify-between gap-1 text-xs tabular-nums">
        <span className="text-muted-foreground">Échelle de 0 à {formatAmount(top)}</span>
        <span aria-live="polite">
          {clock.format(selected.time)} ·{" "}
          <strong>
            {formatAmount(selected.stocks[resource])} {RESOURCES[resource].name.toLowerCase()}
          </strong>
        </span>
      </div>
      <svg
        viewBox="0 0 600 144"
        preserveAspectRatio="none"
        className="h-32 w-full overflow-visible"
        role="img"
        aria-label={`Prévision de stock de ${RESOURCES[resource].name.toLowerCase()} sur ${HOURS} heures`}
      >
        {times.map((time) => (
          <line key={time} x1={x(time)} x2={x(time)} y1={10} y2={136} stroke="var(--border)" />
        ))}
        {[10, 73, 136].map((height) => (
          <line key={height} x1={0} x2={600} y1={height} y2={height} stroke="var(--border)" />
        ))}
        <polygon points={`0,136 ${points} 600,136`} fill="var(--series-1)" fillOpacity=".1" />
        {baseline && (
          <polyline
            points={line(baseline)}
            stroke="var(--muted-foreground)"
            strokeWidth={2}
            strokeDasharray="6 5"
            fill="none"
          />
        )}
        <polyline
          points={points}
          fill="none"
          stroke="var(--series-1)"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <line
          x1={x(selected.time)}
          x2={x(selected.time)}
          y1={8}
          y2={136}
          stroke="var(--foreground)"
          strokeDasharray="3 4"
        />
        <circle
          cx={x(selected.time)}
          cy={y(selected.stocks[resource])}
          r={5}
          fill="var(--series-1)"
          stroke="var(--card)"
          strokeWidth={2}
        />
      </svg>
      <div className="flex justify-between gap-1">
        {times.map((time, i) => {
          const weather = weatherAt(time);
          return (
            <button
              key={time}
              type="button"
              aria-pressed={i * 2 === offset}
              onClick={() => setOffset(i * 2)}
              aria-label={`${clock.format(time)}, ${weather.name}`}
              title={weather.name}
              className="flex flex-col items-center gap-0.5 rounded-2xl px-1.5 py-1 text-xs tabular-nums outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent sm:px-3"
            >
              <span>{clock.format(time)}</span>
              <WeatherIcon id={weather.id} time={time} className="size-7" />
              <span className="text-muted-foreground max-sm:sr-only">{weather.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** L'instantané reste stable pendant qu'on compare les rythmes. Une validation porte
 * uniquement sur la consigne et repart de la partie courante, jamais de la projection. */
export function StockOutlookDialog({
  state,
  dex,
  initial,
  apply,
  onClose,
}: {
  state: GameState;
  dex: Dex;
  initial: ResourceId;
  apply: Apply;
  onClose: () => void;
}) {
  const [base, setBase] = useState(state);
  const [pace, setTrial] = useState(base.pace);
  const [protectWater, setProtectWater] = useState(base.protectWater);
  const [resource, setResource] = useState(initial);
  const baseline = useMemo(() => stockOutlook(base, dex), [base, dex]);
  const changed = pace !== base.pace || protectWater !== base.protectWater;
  const projection = useMemo(
    () => (changed ? stockOutlook({ ...base, pace, protectWater }, dex) : baseline),
    [base, dex, pace, protectWater, changed, baseline],
  );
  const { start, end, produced, used, low, lowAt } = projection.summary(resource);
  const { thirsty, hungry } = projection;
  const delta = end - baseline.summary(resource).end;
  const risk = [
    thirsty && `Soif vers ${clock.format(thirsty)}`,
    hungry && `Faim vers ${clock.format(hungry)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const NoteIcon = risk ? TriangleAlert : CircleCheck;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Prévisions sur {HOURS} h</DialogTitle>
          <DialogDescription>
            À partir de {clock.format(base.lastTick)}, sans nouvelle intervention. Les pauses, les
            récoltes et la météo sont prises en compte.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-2">
          <ToggleGroup
            variant="outline"
            aria-label="Ressource à suivre"
            size="sm"
            value={[resource]}
            onValueChange={([next]) => next && setResource(next as ResourceId)}
          >
            {RESOURCE_IDS.filter((id) => isStored(id) || id === "candy").map((id) => (
              <ToggleGroupItem
                key={id}
                value={id}
                aria-label={RESOURCES[id].name}
                title={RESOURCES[id].name}
              >
                <ResourceIcon id={id} className="size-5" />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button
            size="icon-sm"
            variant="ghost"
            title="Actualiser les prévisions"
            aria-label="Actualiser les prévisions"
            onClick={() => setBase(state)}
          >
            <RefreshCw aria-hidden="true" />
          </Button>
        </div>
        <div className="grid grid-cols-2 items-end gap-x-4 gap-y-2 sm:grid-cols-4">
          <div>
            <h3 className="caption text-muted-foreground">
              {RESOURCES[resource].name} dans {HOURS} h
            </h3>
            <p className="text-2xl display tabular-nums">
              {formatAmount(end)}
              {isStored(resource) && (
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  / {formatAmount(capacityOf(base))}
                </span>
              )}
            </p>
          </div>
          {[
            ["Maintenant", formatAmount(start)],
            ["Production", signed.format(produced)],
            ["Consommation", signed.format(-used)],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col gap-1">
              <span className="caption text-muted-foreground">{label}</span>
              <span className="text-xl display tabular-nums">{value}</span>
            </div>
          ))}
        </div>
        <StockChart
          resource={resource}
          projection={projection}
          baseline={changed ? baseline : undefined}
        />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          <span
            className={cn(
              "flex items-center gap-2 font-medium",
              risk ? "text-destructive" : "text-success",
            )}
          >
            <NoteIcon aria-hidden="true" className="size-4" />
            {risk || "Eau et nourriture suffisantes"}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            Minimum de {formatAmount(low)} à {clock.format(lowAt)}
          </span>
        </div>
        <div className="flex flex-col gap-2 border-t pt-3">
          <h3 className="text-base display">Tester des consignes</h3>
          <ToggleGroup
            variant="segment"
            size="sm"
            aria-label="Rythme à simuler"
            value={[pace]}
            onValueChange={([next]) => next && setTrial(next as PaceId)}
          >
            {PACE_IDS.map((id) => (
              <ToggleGroupItem key={id} value={id}>
                {PACES[id].name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="text-xs text-muted-foreground">{PACES[pace].effect}</p>
          {Object.keys(base.gardens).length > 0 && (
            <label className="flex min-h-10 items-center justify-between gap-3 text-sm font-medium">
              Arroser uniquement avec la pluie et les citernes
              <Switch checked={protectWater} onCheckedChange={setProtectWater} />
            </label>
          )}
          {changed && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm tabular-nums">
                Écart de <strong>{signed.format(delta)}</strong> avec les consignes actuelles
                (pointillés).
              </p>
              <Button
                size="sm"
                onClick={() => {
                  if (
                    apply(setWorkPlan(state, pace, protectWater), "Consignes appliquées au foyer.")
                  )
                    onClose();
                }}
              >
                Appliquer les consignes
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
