import { cn } from "@pokedata/ui/lib/utils";

import { illustrationUrl, spriteUrl } from "@/features/pokedex/sprites";

/**
 * Sprite d'un Pokémon du dex custom, par identifiant PokéAPI. Une forme de
 * puissance garde l'apparence de son espèce : c'est le sprite de l'espèce.
 */
export function CustomDexSprite({
  spriteId,
  size = "sm",
  className,
}: {
  spriteId: number | null;
  size?: "sm" | "lg";
  className?: string;
}) {
  if (spriteId === null) {
    return (
      <span aria-hidden="true" className={cn(size === "lg" ? "size-40" : "size-10", className)} />
    );
  }
  const large = size === "lg";

  return (
    <img
      src={large ? illustrationUrl(spriteId, "hero") : spriteUrl(spriteId)}
      alt=""
      width={large ? 160 : 40}
      height={large ? 160 : 40}
      loading="lazy"
      decoding="async"
      className={cn(
        "shrink-0 object-contain",
        large ? "size-40 drop-shadow-sm" : "size-10 [image-rendering:pixelated]",
        className,
      )}
      onError={(event) => {
        const fallback = spriteUrl(spriteId);
        if (large && event.currentTarget.src !== fallback) event.currentTarget.src = fallback;
      }}
    />
  );
}
