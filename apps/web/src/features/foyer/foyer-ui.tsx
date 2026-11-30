import {
  RESOURCES,
  eventOf,
  nextWeekStart,
  rumorsOf,
  type Dex,
  RESOURCE_IDS,
  type Cost,
  type GameState,
  type Mon,
  type Gains,
  type ResourceId,
} from "@pokedata/game";
import { cn } from "@pokedata/ui/lib/utils";
import type { CSSProperties } from "react";

import { itemSpriteUrl, shinySpriteUrl, spriteUrl } from "@/features/pokedex/sprites";

const ITEMS = new Set<ResourceId>(["pokeball", "superball", "candy"]);

/** Objet officiel qui représente chaque ressource (sprites d'objets de PokéAPI). */
const RESOURCE_ITEMS: Record<ResourceId, string> = {
  berries: "oran-berry",
  water: "fresh-water",
  ore: "hard-stone",
  ingots: "metal-coat",
  energy: "cell-battery",
  fibers: "silk-scarf",
  knowledge: "twisted-spoon",
  pokeball: "poke-ball",
  superball: "great-ball",
  candy: "rare-candy",
};

export function ResourceIcon({ id, className }: { id: ResourceId; className?: string }) {
  return (
    <img
      src={itemSpriteUrl(RESOURCE_ITEMS[id])}
      alt=""
      width={30}
      height={30}
      loading="lazy"
      decoding="async"
      className={cn("size-6 shrink-0 object-contain [image-rendering:pixelated]", className)}
    />
  );
}
const integer = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const perMinute = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

export const formatAmount = (value: number) => integer.format(Math.floor(value));

/** Efficacité « ×1,53 », colorée selon qu'elle est bonne, moyenne ou faible. */
export function EfficiencyPill({ value, className }: { value: number; className?: string }) {
  return (
    <span
      className={cn(
        "rounded-md px-1.5 py-0.5 font-mono text-xs tabular-nums",
        value >= 1.3
          ? "bg-success/10 text-success"
          : value >= 0.8
            ? "bg-chart-2/15 text-chart-2"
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
      src={shiny ? shinySpriteUrl(speciesId) : spriteUrl(speciesId)}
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

/** Stock de chaque ressource et bilan par minute. */
export function ResourceBar({ state, rates }: { state: GameState; rates: Gains }) {
  return (
    <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Ressources">
      {RESOURCE_IDS.map((id) => {
        const rate = (rates[id] ?? 0) * 60;
        return (
          <li
            key={id}
            className={cn(
              "flex shrink-0 items-baseline gap-2 rounded-lg px-3 py-1.5 text-sm",
              ITEMS.has(id) ? "border border-dashed" : "bg-muted",
            )}
          >
            <ResourceIcon id={id} className="self-center" />
            <span className="text-muted-foreground">{RESOURCES[id].name}</span>
            <span className="font-mono font-medium tabular-nums">
              {formatAmount(state.resources[id])}
            </span>
            {rate !== 0 && (
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {perMinute.format(rate)}/min
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Coût d'une action ; ce qui manque est en rouge. */
export function CostList({ cost, state }: { cost: Cost; state: GameState }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
      {Object.entries(cost).map(([id, quantity]) => {
        const missing = state.resources[id as ResourceId] < quantity;
        return (
          <li
            key={id}
            className={cn(
              "flex items-center gap-0.5",
              missing ? "text-destructive" : "text-muted-foreground",
            )}
          >
            <ResourceIcon id={id as ResourceId} className="size-5" />
            <span className="font-mono tabular-nums">{quantity}</span>{" "}
            {RESOURCES[id as ResourceId].name.toLowerCase()}
          </li>
        );
      })}
    </ul>
  );
}

/** Endurance d'un Pokémon : elle se vide au travail et se remplit pendant la pause. */
export function StaminaBar({ mon, className }: { mon: Mon; className?: string }) {
  return (
    <span
      role="meter"
      aria-label={mon.resting ? "Endurance, en pause" : "Endurance"}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(mon.stamina * 100)}
      className={cn("block h-1 overflow-hidden rounded-full bg-border", className)}
    >
      <span
        className={cn(
          "block h-full w-(--stamina) rounded-full",
          mon.resting ? "bg-chart-2" : "bg-success",
        )}
        style={{ "--stamina": `${mon.stamina * 100}%` } as CSSProperties}
      />
    </span>
  );
}

const weekday = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** L'événement de la semaine et ses rumeurs, en tête de page. */
export function WeekBanner({ state, dex }: { state: GameState; dex: Dex }) {
  const event = eventOf(state);
  const rumors = rumorsOf(state, dex);
  return (
    <section
      aria-label="Cette semaine"
      className="flex flex-col gap-1 rounded-xl border bg-card px-4 py-3 text-sm"
    >
      <p>
        <span className="label-mono text-muted-foreground">Cette semaine</span>{" "}
        <strong>{event.name}</strong> : {event.description}{" "}
        <span className="text-xs text-muted-foreground">
          Jusqu'au {weekday.format(nextWeekStart(state.lastTick))}.
        </span>
      </p>
      {rumors.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
          {rumors.map((rumor) => (
            <li key={rumor.species.id} className="flex items-center gap-1">
              <MonSprite speciesId={rumor.species.id} className="size-6" />
              Rumeur : {rumor.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
