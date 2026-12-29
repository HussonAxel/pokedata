import { cn } from "@pokedata/ui/lib/utils";
import { useState } from "react";

import { illustrationUrl, shinySpriteUrl, spriteUrl } from "@/features/pokedex/sprites";

const SURFACE_CLASSES = {
  tinted: "rounded-2xl border type-surface",
  mobile: "@max-lg:rounded-2xl @max-lg:border @max-lg:type-surface",
  none: "",
} as const;

const IMAGE_PADDING = {
  tinted: "p-2 @lg:p-3",
  mobile: "p-2 @lg:p-1",
  none: "p-1",
} as const;

/**
 * Illustration officielle d'un Pokémon, sur fond neutre ou posée
 * directement sur la page (`surface="none"` ou `"mobile"`).
 * Elle apparaît en fondu une fois chargée, et se replie sur le sprite de jeu
 * quand l'illustration manque (certaines formes).
 */
export function PokemonArtwork({
  pokemonId,
  shiny = false,
  type,
  surface = "tinted",
  className,
}: {
  pokemonId: number;
  shiny?: boolean;
  type?: string;
  /** `"mobile"` garde le cadre sur petit écran et libère l'image sur ordinateur. */
  surface?: keyof typeof SURFACE_CLASSES;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const assetKey = `${pokemonId}:${shiny ? "shiny" : "normal"}`;
  const [fallback, setFallback] = useState({ key: assetKey, step: 0 });
  const step = fallback.key === assetKey ? fallback.step : 0;

  const sources = shiny
    ? [illustrationUrl(pokemonId, "hero", true), shinySpriteUrl(pokemonId), spriteUrl(pokemonId)]
    : [illustrationUrl(pokemonId, "hero"), spriteUrl(pokemonId)];
  const src = sources[step] ?? sources[sources.length - 1]!;
  // Les sprites de secours sont en pixel art : ils restent nets une fois agrandis.
  const pixelated = step > 0;

  return (
    <div
      aria-hidden="true"
      data-type={surface === "none" ? undefined : type}
      className={cn(
        "grid size-40 shrink-0 place-items-center overflow-hidden @2xl:size-48",
        SURFACE_CLASSES[surface],
        className,
      )}
    >
      <img
        // Rendue côté serveur, l'image peut finir de charger avant l'hydratation :
        // `onLoad` ne se déclencherait jamais, on vérifie donc son état au montage.
        ref={(image) => {
          if (image?.complete && image.naturalWidth > 0) setLoaded(true);
        }}
        src={src}
        alt=""
        width={224}
        height={224}
        fetchPriority="high"
        decoding="async"
        data-loaded={loaded || undefined}
        className={cn(
          "size-full object-contain opacity-0 drop-shadow-md transition-opacity duration-300 data-loaded:opacity-100 motion-reduce:transition-none",
          IMAGE_PADDING[surface],
          pixelated && "[image-rendering:pixelated]",
        )}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (step < sources.length - 1) setFallback({ key: assetKey, step: step + 1 });
        }}
      />
    </div>
  );
}
