import { createFileRoute } from "@tanstack/react-router";
import sharp from "sharp";

import { ILLUSTRATION_SIZES, artworkUrl } from "@/features/pokedex/sprites";

/** Identifiants PokéAPI : espèces jusqu'à quatre chiffres, formes à partir de 10001. */
const FILE_PATTERN = /^([1-9]\d{0,3}|10\d{3})(-shiny)?\.webp$/;
const SIZES: Record<string, number> = Object.fromEntries(
  Object.values(ILLUSTRATION_SIZES).map((size) => [String(size), size]),
);

/**
 * Images déjà réduites, gardées en mémoire (une dizaine de Mo pour tout le Pokédex). Une
 * promesse en cours est partagée : deux visiteurs ne provoquent qu'un téléchargement.
 * `null` : la source n'a pas d'illustration pour ce Pokémon.
 */
const cache = new Map<string, Promise<Uint8Array<ArrayBuffer> | null>>();

async function resizedArtwork(pokemonId: number, size: number, shiny: boolean) {
  const source = await fetch(artworkUrl(pokemonId, shiny), {
    signal: AbortSignal.timeout(10_000),
  });
  if (source.status === 404) return null;
  if (!source.ok) throw new Error(`Illustration ${pokemonId} : réponse ${source.status}`);
  const image = await sharp(await source.arrayBuffer())
    .resize(size, size, { fit: "inside" })
    .webp({ quality: 82 })
    .toBuffer();
  return new Uint8Array(image);
}

function cachedArtwork(pokemonId: number, size: number, shiny: boolean) {
  const key = `${size}/${pokemonId}${shiny ? "-shiny" : ""}`;
  const known = cache.get(key);
  if (known) return known;
  const image = resizedArtwork(pokemonId, size, shiny);
  cache.set(key, image);
  // Une panne passagère ne doit pas être retenue.
  image.catch(() => cache.delete(key));
  return image;
}

/** Illustration officielle réduite, mise en cache par le navigateur et par Cloudflare. */
export const Route = createFileRoute("/api/illustrations/$taille/$fichier")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const size = SIZES[params.taille];
        const match = FILE_PATTERN.exec(params.fichier);
        const pokemonId = Number(match?.[1]);
        if (!size || !pokemonId) return new Response(null, { status: 404 });

        const image = await cachedArtwork(pokemonId, size, !!match?.[2]).catch((error: unknown) => {
          console.error(error);
          return undefined;
        });
        if (image === undefined) return new Response(null, { status: 502 });
        if (image === null) {
          return new Response(null, {
            status: 404,
            headers: { "Cache-Control": "public, max-age=86400" },
          });
        }
        return new Response(image, {
          headers: {
            "Content-Type": "image/webp",
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      },
    },
  },
});
