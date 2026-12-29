import { useState } from "react";

import { shinySpriteUrl, spriteUrl } from "@/features/pokedex/sprites";

/** Sprite de jeu d'une variété, ou de l'une de ses formes s'il existe. */
export function PokemonSprite({
  pokemonId,
  formIdentifier,
  shiny = false,
}: {
  pokemonId: number;
  formIdentifier?: string | null;
  shiny?: boolean;
}) {
  const assetKey = `${pokemonId}:${formIdentifier ?? ""}:${shiny ? "shiny" : "normal"}`;
  const [fallback, setFallback] = useState({ key: assetKey, step: 0 });
  const step = fallback.key === assetKey ? fallback.step : 0;

  const sources = shiny
    ? [
        ...(formIdentifier ? [shinySpriteUrl(`${pokemonId}-${formIdentifier}`)] : []),
        shinySpriteUrl(pokemonId),
        spriteUrl(pokemonId),
      ]
    : [
        ...(formIdentifier ? [spriteUrl(`${pokemonId}-${formIdentifier}`)] : []),
        spriteUrl(pokemonId),
      ];
  const src = sources[step] ?? sources[sources.length - 1]!;

  return (
    <img
      src={src}
      alt=""
      width={64}
      height={64}
      loading="lazy"
      decoding="async"
      className="size-16 shrink-0 object-contain"
      onError={() => {
        if (step < sources.length - 1) setFallback({ key: assetKey, step: step + 1 });
      }}
    />
  );
}
