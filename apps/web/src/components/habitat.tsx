import { cn } from "@pokedata/ui/lib/utils";
import type { ComponentProps, CSSProperties } from "react";

import { SCENES, type Biome, type Scene } from "@/components/habitat-scenes";

/** Paysage de chaque type : là où l'on croise ses Pokémon. */
const TYPE_BIOMES: Record<string, Biome> = {
  normal: "meadow",
  grass: "meadow",
  bug: "meadow",
  fairy: "meadow",
  water: "sea",
  ice: "snow",
  fire: "volcano",
  ground: "desert",
  rock: "desert",
  fighting: "desert",
  dragon: "peaks",
  flying: "peaks",
  electric: "city",
  steel: "city",
  ghost: "forest",
  dark: "forest",
  poison: "forest",
  psychic: "forest",
  stellar: "peaks",
};

export const habitatOf = (type: string | undefined): Biome =>
  TYPE_BIOMES[type ?? "grass"] ?? "meadow";

/** Course du soleil, en unités du dessin : de derrière les collines à sa place dans le ciel. */
const SUN_COURSE = 230;

/**
 * Panneau peint du paysage d'un type : la signature visuelle du site (docs/design.md). Le type
 * donne le lieu et les couleurs ; le contenu se pose par-dessus.
 *
 * `aside` garde le paysage entier à droite d'un bandeau bas, fondu vers le ciel du côté du texte ;
 * sur mobile, où le texte passe devant, il s'efface à moitié.
 * `progress` (0 à 1) fait monter le soleil avec une progression.
 */
export function Habitat({
  type = "grass",
  aside = false,
  progress = 1,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { type?: string; aside?: boolean; progress?: number }) {
  const scene: Scene = SCENES[habitatOf(type)];
  const [x, y, radius] = scene.sun;
  const veil = <path d={scene.veil} className="fill-(--habitat-veil)" />;

  return (
    <div
      data-type={type}
      className={cn("relative isolate overflow-hidden habitat", className)}
      {...props}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 1600 500"
        preserveAspectRatio={aside ? "xMaxYMax slice" : "xMidYMax slice"}
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 -z-10 h-full",
          aside ? "w-full max-w-2xl mask-l-from-35% max-sm:opacity-40" : "w-full",
        )}
      >
        <circle
          cx={x}
          cy={y}
          r={radius}
          className="translate-y-(--sunrise) fill-(--habitat-sun) transition-transform duration-1000 ease-out motion-reduce:transition-none"
          style={{ "--sunrise": `${(1 - progress) * SUN_COURSE}px` } as CSSProperties}
        />
        <path d={scene.far} className="fill-(--habitat-far)" />
        {scene.veilInFront ? null : veil}
        <path d={scene.mid} className="fill-(--habitat-mid)" />
        {scene.veilInFront ? veil : null}
        <path d={scene.near} className="fill-(--habitat-near)" />
      </svg>
      {children}
    </div>
  );
}
