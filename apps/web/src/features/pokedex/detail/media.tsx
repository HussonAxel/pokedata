import { cn } from "@pokedata/ui/lib/utils";
import { useState } from "react";

import {
  Section,
  SectionContent,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "@/components/section";
import { usePokemonDetail } from "@/features/pokedex/detail/context";
import { VERSION_GROUPS } from "@/features/pokedex/game-version";
import {
  artworkUrl,
  GAME_SPRITES,
  gameSpriteUrl,
  shinySpriteUrl,
  spriteUrl,
} from "@/features/pokedex/sprites";

type Media = { src: string; alt: string; caption: string; pixelated?: boolean };

export function MediaSection() {
  const { pokemon, games, game } = usePokemonDetail();
  const media: Media[] = [
    { src: spriteUrl(pokemon.id), alt: `Sprite de ${pokemon.name}`, caption: "Sprite classique" },
    {
      src: artworkUrl(pokemon.id),
      alt: `Illustration officielle de ${pokemon.name}`,
      caption: "Illustration officielle",
    },
    {
      src: shinySpriteUrl(pokemon.id),
      alt: `Sprite chromatique de ${pokemon.name}`,
      caption: "Version chromatique",
    },
  ];

  return (
    <Section id="medias">
      <SectionHeader>
        <SectionTitle>Médias</SectionTitle>
        <SectionDescription>
          Sprites officiels PokeAPI/Sprites. Les cris seront ajoutés avec le futur pipeline média.
        </SectionDescription>
      </SectionHeader>
      <SectionContent>
        <div className="flex flex-col gap-6">
          <MediaGrid media={media} />
          <GameSprites
            pokemonId={pokemon.id}
            name={pokemon.name}
            games={game === null ? games : [game]}
          />
        </div>
      </SectionContent>
    </Section>
  );
}

/**
 * Sprites de jeu : un par jeu de la génération, ou toutes les variantes du jeu
 * choisi dans l'en-tête (fixe, chromatique, animé).
 */
function GameSprites({
  pokemonId,
  name,
  games,
}: {
  pokemonId: number;
  name: string;
  games: number[];
}) {
  const withSprites = games.flatMap((id) => {
    const sprites = GAME_SPRITES[id];
    return sprites ? [{ id, sprites, title: VERSION_GROUPS[id]?.name ?? `Jeu ${id}` }] : [];
  });
  if (!withSprites.length) return null;

  const media: Media[] =
    withSprites.length === 1
      ? variants(withSprites[0]!.sprites, pokemonId, name)
      : withSprites.map(({ sprites, title }) => ({
          src: gameSpriteUrl(sprites, pokemonId),
          alt: `Sprite de ${name} dans ${title}`,
          caption: title,
          pixelated: sprites.pixelated,
        }));

  return (
    <div className="flex flex-col gap-3">
      <h3 className="label-mono text-muted-foreground">
        {withSprites.length === 1 ? `Sprites · ${withSprites[0]!.title}` : "Sprites de jeu"}
      </h3>
      <MediaGrid media={media} small />
    </div>
  );
}

function variants(
  sprites: NonNullable<(typeof GAME_SPRITES)[number]>,
  pokemonId: number,
  name: string,
): Media[] {
  const options = [
    { caption: "Normal", shiny: false, animated: false },
    { caption: "Chromatique", shiny: true, animated: false },
    { caption: "Animé", shiny: false, animated: true },
    { caption: "Animé chromatique", shiny: true, animated: true },
  ].filter((option) => (sprites.shiny || !option.shiny) && (sprites.animated || !option.animated));
  return options.map(({ caption, ...option }) => ({
    src: gameSpriteUrl(sprites, pokemonId, option),
    alt: `Sprite ${caption.toLowerCase()} de ${name}`,
    caption,
    pixelated: sprites.pixelated,
  }));
}

function MediaGrid({ media, small = false }: { media: Media[]; small?: boolean }) {
  return (
    <div
      className={cn(
        "grid gap-3",
        small ? "grid-cols-2 @lg:grid-cols-4 @3xl:grid-cols-5" : "@lg:grid-cols-3",
      )}
    >
      {media.map((entry) => (
        <MediaFigure key={entry.src} entry={entry} small={small} />
      ))}
    </div>
  );
}

/** Image et légende ; retirée si le dépôt n'a pas ce sprite pour ce Pokémon. */
function MediaFigure({ entry, small }: { entry: Media; small: boolean }) {
  const [missing, setMissing] = useState(false);
  if (missing) return null;

  return (
    <figure className="flex flex-col items-center justify-between gap-3 rounded-lg border bg-muted/50 p-4">
      <img
        src={entry.src}
        alt={entry.alt}
        width={200}
        height={200}
        loading="lazy"
        decoding="async"
        onError={() => setMissing(true)}
        className={cn(
          "object-contain",
          small ? "size-24" : "size-40",
          entry.pixelated && "[image-rendering:pixelated]",
        )}
      />
      <figcaption className="label-mono text-center text-muted-foreground">
        {entry.caption}
      </figcaption>
    </figure>
  );
}
