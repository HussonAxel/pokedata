import {
  RESOURCES,
  RESOURCE_IDS,
  capacityOf,
  isStored,
  moodOf,
  type BuildingKind,
  type Cost,
  type GameState,
  type Gains,
  type Mon,
  type ResourceId,
} from "@pokedata/game";
import { Badge } from "@pokedata/ui/components/badge";
import { Progress } from "@pokedata/ui/components/progress";
import { cn } from "@pokedata/ui/lib/utils";
import type { ReactNode } from "react";

import { illustrationUrl } from "@/features/pokedex/sprites";

import { foyerAsset } from "./assets";
import { portraitOf, propPath } from "./scene/art";

const integer = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const signed = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});
const signedPercent = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

export const formatAmount = (value: number) => integer.format(Math.floor(value));
export const formatRate = (perSecond: number) => signed.format(perSecond * 60);
export const formatBonus = (value: number) => signedPercent.format(value);

/** « 45 min », « 3 h » : une durée courte, en minutes. */
export const formatMinutes = (value: number) =>
  value < 60 ? `${Math.max(1, Math.round(value))} min` : `${Math.round(value / 60)} h`;

export function ResourceIcon({ id, className }: { id: ResourceId; className?: string }) {
  return (
    <img
      src={foyerAsset(`icons/${id}.webp`)}
      alt=""
      width={28}
      height={28}
      decoding="async"
      className={cn("size-6 shrink-0 object-contain", className)}
    />
  );
}

/** Image d'une construction, tirée des mêmes objets que la carte. */
export function BuildingPicture({
  kind,
  level,
  className,
}: {
  kind: BuildingKind;
  level?: number;
  className?: string;
}) {
  return (
    <img
      src={foyerAsset(propPath(portraitOf(kind, level)))}
      alt=""
      width={64}
      height={64}
      loading="lazy"
      decoding="async"
      className={cn("size-14 shrink-0 object-contain", className)}
    />
  );
}

/** Efficacité « ×1,53 », colorée selon qu'elle est bonne, moyenne ou faible. */
export function EfficiencyPill({ value, className }: { value: number; className?: string }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
        value >= 1.3
          ? "bg-success/10 text-success"
          : value >= 0.8
            ? "bg-chart-2/15 text-foreground"
            : "bg-destructive/10 text-destructive",
        className,
      )}
    >
      ×{decimal.format(value)}
    </span>
  );
}

export function MonSprite({
  speciesId,
  shiny = false,
  className,
}: {
  speciesId: number;
  shiny?: boolean;
  className?: string;
}) {
  return (
    <img
      src={illustrationUrl(speciesId, "list", shiny)}
      title={shiny ? "Chromatique" : undefined}
      alt=""
      width={48}
      height={48}
      loading="lazy"
      decoding="async"
      className={cn("size-12 shrink-0 object-contain", className)}
    />
  );
}

const toneOf = (share: number) => (share >= 0.7 ? "default" : share >= 0.4 ? "warning" : "danger");

/** Un besoin ou une réserve : libellé, barre, et le chiffre toujours écrit. */
export function Gauge({
  label,
  value,
  max,
  note,
}: {
  label: string;
  value: number;
  max: number;
  note?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-[6rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm">
        <span className="truncate">{label}</span>
        <Progress aria-label={label} value={value} max={max} tone={toneOf(value / max)} />
        <span className="text-right text-muted-foreground tabular-nums">
          {integer.format(value)}/{max}
        </span>
      </div>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

/** Humeur : son nom, son chiffre et sa barre. */
export function MoodLine({ mood, className }: { mood: number; className?: string }) {
  return (
    <span className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span className="flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate">{moodOf(mood).name}</span>
        <span className="text-muted-foreground tabular-nums">{Math.round(mood)}</span>
      </span>
      <Progress aria-label="Humeur" value={mood} size="sm" tone={toneOf(mood / 78)} />
    </span>
  );
}

/**
 * Réserve de chaque ressource, son bilan par minute et la place qu'il reste. Une réserve
 * pleine ou qui se vide se signale en toutes lettres, pas seulement par la couleur.
 */
export function ResourceStrip({
  state,
  rates,
  onForecast,
}: {
  state: GameState;
  rates: Gains;
  onForecast: (id: ResourceId) => void;
}) {
  const capacity = capacityOf(state);
  return (
    <ul aria-label="Ressources" className="flex shrink-0 gap-2 overflow-x-auto pb-0.5">
      {RESOURCE_IDS.map((id) => {
        const stock = state.resources[id];
        const rate = rates[id] ?? 0;
        const stored = isStored(id);
        const full = stored && stock >= capacity - 0.5;
        const falling = rate * 60 < -0.05;
        return (
          <li
            key={id}
            title={
              stored
                ? `${RESOURCES[id].name} : ${formatAmount(stock)} sur ${formatAmount(capacity)}`
                : RESOURCES[id].name
            }
            className={cn(
              "relative flex flex-col justify-center gap-1.5 rounded-2xl bg-card px-3 py-2",
              stored ? "min-w-32 flex-1" : "min-w-18",
            )}
          >
            {(stored || id === "candy") && (
              <button
                type="button"
                className="absolute inset-0 rounded-2xl outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                aria-label={`Prévisions · ${RESOURCES[id].name}`}
                onClick={() => onForecast(id)}
              />
            )}
            <span className="flex items-center gap-2">
              <ResourceIcon id={id} className="size-8" />
              <span className="flex min-w-0 flex-col">
                <span className="sr-only">{RESOURCES[id].name}</span>
                <span className="text-lg leading-tight display tabular-nums">
                  {formatAmount(stock)}
                </span>
                {stored && (
                  <span
                    className={cn(
                      "text-xs whitespace-nowrap tabular-nums",
                      full || falling ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {full ? "plein" : `${formatRate(rate)}/min`}
                  </span>
                )}
              </span>
            </span>
            {stored && (
              <Progress
                aria-label={`Réserve : ${RESOURCES[id].name}`}
                value={Math.min(stock, capacity)}
                max={capacity}
                size="sm"
                tone={full ? "warning" : "default"}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Coût d'une action ; ce qui manque est en rouge. Sans partie, une simple liste (récompense). */
export function CostList({
  cost,
  state,
  compact = false,
}: {
  cost: Cost;
  state?: GameState;
  /** Sans le nom des ressources, pour les vignettes étroites. */
  compact?: boolean;
}) {
  return (
    <ul className="flex flex-wrap gap-x-2.5 gap-y-1 text-xs">
      {Object.entries(cost).map(([id, quantity]) => {
        const resource = id as ResourceId;
        const name = RESOURCES[resource].name;
        return (
          <li
            key={id}
            title={name}
            className={cn(
              "flex items-center gap-1 tabular-nums",
              state && state.resources[resource] < quantity
                ? "text-destructive"
                : "text-muted-foreground",
            )}
          >
            <ResourceIcon id={resource} className="size-5" />
            {quantity}
            <span className={cn(compact && "sr-only")}>{name.toLowerCase()}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Endurance d'un Pokémon : elle se vide au travail et se remplit pendant la pause. */
export function StaminaBar({ mon, className }: { mon: Mon; className?: string }) {
  return (
    <Progress
      aria-label={mon.resting ? "Endurance, en pause" : "Endurance"}
      value={mon.stamina * 100}
      size="sm"
      tone={mon.resting ? "warning" : "success"}
      className={className}
    />
  );
}

/** Une partie d'un panneau latéral : un petit titre, une note à droite, puis le contenu. */
export function PanelSection({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2.5 border-t pt-4">
      <header className="flex items-baseline justify-between gap-3">
        <h3 className="font-heading text-base font-semibold">{title}</h3>
        {aside && <span className="text-xs text-muted-foreground tabular-nums">{aside}</span>}
      </header>
      {children}
    </section>
  );
}

/** Bonus ou malus, avec sa raison : « Pluie +35 % ». */
export function BonusBadge({ name, value }: { name: string; value: number }) {
  return (
    <Badge variant={value > 0 ? "secondary" : "destructive"}>
      {name} {formatBonus(value)}
    </Badge>
  );
}
