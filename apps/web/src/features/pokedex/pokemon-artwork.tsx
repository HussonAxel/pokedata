import { cn } from "@pokedata/ui/lib/utils";
import { useState } from "react";

import { illustrationUrl, spriteUrl } from "@/features/pokedex/sprites";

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
 * Illustration officielle d'un Pokémon, teintée de son type principal ou posée
 * directement sur un panneau déjà teinté (`surface="none"` ou `"mobile"`).
 * Elle apparaît en fondu une fois chargée, et se replie sur le sprite de jeu
 * quand l'illustration manque (certaines formes).
 */
export function PokemonArtwork({
  pokemonId,
  type,
  surface = "tinted",
  className,
}: {
  pokemonId: number;
  type?: string;
  /** `"mobile"` garde le cadre teinté sur petit écran et libère l'image sur ordinateur. */
  surface?: keyof typeof SURFACE_CLASSES;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);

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
        src={illustrationUrl(pokemonId, "hero")}
        alt=""
        width={224}
        height={224}
        fetchPriority="high"
        decoding="async"
        data-loaded={loaded || undefined}
        className={cn(
          "size-full object-contain opacity-0 drop-shadow-md transition-opacity duration-300 data-loaded:opacity-100 motion-reduce:transition-none",
          IMAGE_PADDING[surface],
        )}
        onLoad={() => setLoaded(true)}
        onError={(event) => {
          const fallback = spriteUrl(pokemonId);
          if (event.currentTarget.src !== fallback) {
            event.currentTarget.src = fallback;
            // Le sprite est en pixel art : il reste net une fois agrandi.
            event.currentTarget.classList.add("[image-rendering:pixelated]");
          }
        }}
      />
    </div>
  );
}
