import { readFile } from "node:fs/promises";

import { createClient } from "./db.ts";

/** Version du format produit par l'outil d'export (champ `meta.format`). */
const SUPPORTED_FORMAT = 1;

type CustomDexMeta = {
  slug: string;
  title: string;
  romSha256: string;
  format: number;
};

function readMeta(value: unknown): CustomDexMeta {
  const meta = (value as { meta?: Partial<CustomDexMeta> } | null)?.meta;
  if (
    !meta ||
    typeof meta.slug !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.slug) ||
    typeof meta.title !== "string" ||
    typeof meta.romSha256 !== "string"
  ) {
    throw new Error(
      "Fichier invalide : `meta.slug`, `meta.title` et `meta.romSha256` sont requis.",
    );
  }
  if (meta.format !== SUPPORTED_FORMAT) {
    throw new Error(
      `Format ${String(meta.format)} non pris en charge (attendu : ${SUPPORTED_FORMAT}).`,
    );
  }
  return meta as CustomDexMeta;
}

/**
 * Importe le Pokédex d'un jeu modifié, exporté en JSON depuis sa ROM. Le fichier
 * remplace la version précédente du même jeu (`meta.slug`) ; il reste hors du
 * dépôt, car ses données appartiennent à l'auteur du jeu.
 *
 *   pnpm ingest:custom-dex chemin/vers/dex.json
 */
export async function runCustomDex() {
  const path = process.argv[3];
  if (!path) throw new Error("Usage : pnpm ingest:custom-dex <fichier.json>");

  const text = await readFile(path, "utf8");
  const meta = readMeta(JSON.parse(text));
  const client = createClient();
  await client.connect();

  try {
    await client.query(
      `insert into custom_dex (slug, title, data, source_sha256, imported_at)
       values ($1, $2, $3::jsonb, $4, now())
       on conflict (slug) do update
          set title = excluded.title,
              data = excluded.data,
              source_sha256 = excluded.source_sha256,
              imported_at = excluded.imported_at`,
      [meta.slug, meta.title, text, meta.romSha256],
    );
    console.log(`${meta.title} (${meta.slug}) importé depuis ${path}.`);
  } finally {
    await client.end();
  }
}
