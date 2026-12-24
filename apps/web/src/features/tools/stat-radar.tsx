import { Button } from "@pokedata/ui/components/button";
import { cn } from "@pokedata/ui/lib/utils";
import { useState } from "react";

import { STAT_LABELS, STAT_SHORT_LABELS } from "@/features/pokedex/detail-format";
import { RADAR_STEP, radarAxes, radarMax, radarPoint, radarPolygon } from "@/features/tools/radar";

/** Rayon du plus grand anneau, en unités du dessin ; les libellés occupent la marge autour. */
const RADIUS = 100;
const LABEL_RADIUS = 116;

type Member = { id: number; name: string; stats: Record<string, number> };

/** Tracé du point de chaque série, centré sur l'origine : la forme double la couleur. */
const MARKERS = [
  "M-4 0A4 4 0 1 1 4 0A4 4 0 1 1 -4 0Z",
  "M-3.6 -3.6H3.6V3.6H-3.6Z",
  "M0 -4.8L4.6 3.6H-4.6Z",
  "M0 -5L5 0L0 5L-5 0Z",
];

/** Point d'une série seul, pour la légende et l'en-tête du tableau. */
export function SeriesMarker({ index }: { index: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-6 -6 12 12"
      data-series={index + 1}
      className="size-3 shrink-0 fill-(--series)"
    >
      <path d={MARKERS[index]} />
    </svg>
  );
}

/**
 * Profils de statistiques superposés, un polygone par Pokémon. Les valeurs exactes sont dans la
 * légende, statistique par statistique ; le tableau de comparaison les donne toutes.
 */
export function StatRadar({ members }: { members: Member[] }) {
  const [stat, setStat] = useState<string | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  // Un Pokémon retiré de la comparaison ne doit pas laisser les autres estompés.
  const highlighted = hovered ?? (members.some((member) => member.id === pinned) ? pinned : null);
  const axes = radarAxes(members[0]?.stats ?? {});
  const max = radarMax(members.flatMap((member) => axes.map((axis) => member.stats[axis] ?? 0)));
  const rings = Array.from(
    { length: Math.floor(max / RADAR_STEP) },
    (_, index) => (index + 1) * RADAR_STEP,
  );
  const active = stat !== null && axes.includes(stat) ? stat : null;
  const valueOf = (member: Member) =>
    active === null
      ? axes.reduce((sum, axis) => sum + (member.stats[axis] ?? 0), 0)
      : (member.stats[active] ?? 0);

  return (
    <div className="grid items-center gap-6 @2xl:grid-cols-2 @2xl:gap-10">
      <svg
        role="group"
        aria-label="Radar des statistiques de base"
        viewBox="-165 -128 330 250"
        className="mx-auto w-full max-w-md"
        onPointerLeave={() => setStat(null)}
      >
        <g aria-hidden="true" fill="none" className="stroke-border">
          {rings.map((ring) => (
            <polygon
              key={ring}
              points={radarPolygon(axes.map(() => (ring / max) * RADIUS))}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {axes.map((axis, index) => {
            const { x, y } = radarPoint(index, axes.length, RADIUS);
            return (
              <line
                key={axis}
                x2={x}
                y2={y}
                vectorEffect="non-scaling-stroke"
                className={cn(axis === active && "stroke-foreground")}
              />
            );
          })}
        </g>

        {members.map((member, index) => (
          <g
            key={member.id}
            aria-hidden="true"
            data-series={index + 1}
            className={cn(
              "transition-opacity motion-reduce:transition-none",
              highlighted !== null && highlighted !== member.id && "opacity-15",
            )}
          >
            <polygon
              points={radarPolygon(axes.map((axis) => ((member.stats[axis] ?? 0) / max) * RADIUS))}
              vectorEffect="non-scaling-stroke"
              className="fill-(--series)/10 stroke-(--series) stroke-2 [stroke-linejoin:round]"
            />
            {axes.map((axis, position) => {
              const { x, y } = radarPoint(
                position,
                axes.length,
                ((member.stats[axis] ?? 0) / max) * RADIUS,
              );
              return (
                <path
                  key={axis}
                  d={MARKERS[index]}
                  transform={`translate(${x} ${y})`}
                  vectorEffect="non-scaling-stroke"
                  // Liseré de la couleur du fond : deux points qui se chevauchent restent lisibles.
                  className="fill-(--series) stroke-card stroke-2 [paint-order:stroke]"
                />
              );
            })}
          </g>
        ))}

        {/* Graduations, au-dessus des tracés pour rester lisibles. */}
        <g
          aria-hidden="true"
          fontSize={9}
          textAnchor="middle"
          dominantBaseline="middle"
          className="fill-muted-foreground stroke-card stroke-2 font-mono [paint-order:stroke]"
        >
          {rings.map((ring) => {
            // Au milieu d'un côté de l'anneau : aucun point de donnée ne passe par là.
            const side = Math.cos(Math.PI / axes.length) * (ring / max) * RADIUS;
            return (
              <text key={ring} {...radarPoint(0.5, axes.length, side)}>
                {ring}
              </text>
            );
          })}
        </g>

        {axes.map((axis, index) => {
          const label = radarPoint(index, axes.length, LABEL_RADIUS);
          const [from, to] = [index - 0.5, index + 0.5].map((edge) =>
            radarPoint(edge, axes.length, RADIUS * 1.5),
          );
          return (
            <g
              key={axis}
              role="img"
              tabIndex={0}
              aria-label={`${STAT_LABELS[axis] ?? axis} : ${members
                .map((member) => `${member.name} ${member.stats[axis] ?? 0}`)
                .join(", ")}`}
              className="group/axis outline-none"
              onPointerEnter={() => setStat(axis)}
              onPointerDown={() => setStat(axis)}
              onFocus={() => setStat(axis)}
              onBlur={() => setStat(null)}
            >
              {/* Tout le secteur réagit, pas seulement les points. */}
              <polygon
                points={`0,0 ${from?.x},${from?.y} ${to?.x},${to?.y}`}
                className="fill-transparent"
              />
              <text
                x={label.x}
                y={label.y}
                textAnchor={Math.abs(label.x) < 1 ? "middle" : label.x > 0 ? "start" : "end"}
                dominantBaseline="middle"
                fontSize={11}
                className={cn(
                  "fill-muted-foreground font-mono group-focus-visible/axis:underline",
                  axis === active && "fill-foreground font-bold",
                )}
              >
                {STAT_SHORT_LABELS[axis] ?? axis}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex min-w-0 flex-col gap-2">
        <p className="flex justify-between gap-3 px-2.5 label-mono text-muted-foreground">
          <span>Pokémon</span>
          <span>{active === null ? "Total" : (STAT_LABELS[active] ?? active)}</span>
        </p>
        <ul className="flex flex-col">
          {members.map((member, index) => (
            <li key={member.id} className="border-b border-dashed last:border-b-0">
              <Button
                variant="ghost"
                className="my-1 w-full justify-start"
                aria-pressed={pinned === member.id}
                onClick={() => setPinned(pinned === member.id ? null : member.id)}
                onPointerEnter={() => setHovered(member.id)}
                onPointerLeave={() => setHovered(null)}
              >
                <SeriesMarker index={index} />
                <span className="min-w-0 flex-1 truncate text-left">{member.name}</span>
                <span className="font-mono tabular-nums">{valueOf(member)}</span>
              </Button>
            </li>
          ))}
        </ul>
        <p className="px-2.5 text-xs text-muted-foreground">
          Parcourez le radar pour lire une statistique, la liste pour isoler un Pokémon.
        </p>
      </div>
    </div>
  );
}
