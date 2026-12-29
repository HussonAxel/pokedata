import { createFileRoute } from "@tanstack/react-router";
import sharp from "sharp";

import { SHEET_FRAMES, SHEET_ROWS } from "@/features/foyer/sprite-sheet";
import { animatedSpriteUrl, homeSpriteUrl } from "@/features/pokedex/sprites";

const FILE_PATTERN = /^([1-9]\d{0,3})(-shiny)?\.webp$/;
/** Hauteur d'un Pokémon qui n'a qu'une image fixe (les animés font 45 à 110 px). */
const STATIC_SIZE = 72;

/**
 * Planches déjà assemblées, gardées en mémoire. Une promesse en cours est partagée : dix
 * joueurs qui croisent le même Pokémon ne provoquent qu'un téléchargement.
 * `null` : aucune image pour ce Pokémon.
 */
const cache = new Map<string, Promise<Uint8Array<ArrayBuffer> | null>>();
/** Au-delà, les plus anciennes laissent leur place (une planche pèse 20 à 80 Ko). */
const CACHE_LIMIT = 400;

async function download(url: string): Promise<Buffer | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url} : réponse ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

interface Frame {
  input: Buffer;
  width: number;
  height: number;
}

/** Images d'un GIF, réparties également sur sa durée. */
async function framesOf(gif: Buffer): Promise<Frame[]> {
  const { pages = 1 } = await sharp(gif).metadata();
  return Promise.all(
    Array.from({ length: SHEET_FRAMES }, async (_, index) => {
      const page = Math.floor((index * pages) / SHEET_FRAMES);
      const { data, info } = await sharp(gif, { page })
        .ensureAlpha()
        .png()
        .toBuffer({ resolveWithObject: true });
      return { input: data, width: info.width, height: info.height };
    }),
  );
}

async function stillFrames(image: Buffer): Promise<Frame[]> {
  const { data, info } = await sharp(image)
    .trim()
    .resize(STATIC_SIZE, STATIC_SIZE, { fit: "inside" })
    .png()
    .toBuffer({ resolveWithObject: true });
  const frame = { input: data, width: info.width, height: info.height };
  return Array.from({ length: SHEET_FRAMES }, () => frame);
}

/** Assemble la planche : de face en haut, de dos en bas, les pattes au bas de chaque case. */
async function buildSheet(speciesId: number, shiny: boolean) {
  const [frontGif, backGif] = await Promise.all([
    download(animatedSpriteUrl(speciesId, false, shiny)),
    download(animatedSpriteUrl(speciesId, true, shiny)),
  ]);
  let front: Frame[];
  if (frontGif) front = await framesOf(frontGif);
  else {
    const still = await download(homeSpriteUrl(speciesId, shiny));
    if (!still) return null;
    front = await stillFrames(still);
  }
  const back = frontGif && backGif ? await framesOf(backGif) : front;
  const rows = [front, back];
  const all = rows.flat();
  const width = Math.max(...all.map((frame) => frame.width));
  const height = Math.max(...all.map((frame) => frame.height));
  const sheet = await sharp({
    create: {
      width: width * SHEET_FRAMES,
      height: height * SHEET_ROWS,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(
      rows.flatMap((frames, row) =>
        frames.map((frame, column) => ({
          input: frame.input,
          left: column * width + Math.floor((width - frame.width) / 2),
          top: (row + 1) * height - frame.height,
        })),
      ),
    )
    .webp({ quality: 90, alphaQuality: 100, smartSubsample: true })
    .toBuffer();
  return new Uint8Array(sheet);
}

function cachedSheet(speciesId: number, shiny: boolean) {
  const key = `${speciesId}${shiny ? "-shiny" : ""}`;
  const known = cache.get(key);
  if (known) return known;
  const sheet = buildSheet(speciesId, shiny);
  cache.set(key, sheet);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  // Une panne passagère ne doit pas être retenue.
  sheet.catch(() => cache.delete(key));
  return sheet;
}

/** Planche animée d'un Pokémon pour la carte du Foyer, gardée par le navigateur. */
export const Route = createFileRoute("/api/foyer/sprites/$fichier")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const match = FILE_PATTERN.exec(params.fichier);
        if (!match) return new Response(null, { status: 404 });
        const sheet = await cachedSheet(Number(match[1]), !!match[2]).catch((error: unknown) => {
          console.error(error);
          return undefined;
        });
        if (sheet === undefined) return new Response(null, { status: 502 });
        if (sheet === null) {
          return new Response(null, {
            status: 404,
            headers: { "Cache-Control": "public, max-age=86400" },
          });
        }
        return new Response(sheet, {
          headers: {
            "Content-Type": "image/webp",
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      },
    },
  },
});
