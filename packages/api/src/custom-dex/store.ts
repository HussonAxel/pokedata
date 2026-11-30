import { customDex } from "@pokedata/db/schema/custom-dex";
import { asc, eq, sql } from "drizzle-orm";

import type { Context } from "../context";
import { LATEST_GENERATION } from "../catalog-input";
import {
  buildDexModel,
  type Catalog,
  type CatalogName,
  type CatalogNames,
  type CatalogVariety,
  type DexModel,
} from "./model";
import type { CustomDexSource } from "./source";

type Db = Context["db"];

/** Table du catalogue, sa table de noms et la colonne qui les relie. Des constantes : rien ne vient de la requête. */
const NAME_TABLES = {
  species: ["species", "species_name", "species_id"],
  moves: ["move", "move_name", "move_id"],
  abilities: ["ability", "ability_name", "ability_id"],
  items: ["item", "item_name", "item_id"],
  locations: ["location", "location_name", "location_id"],
  eggGroups: ["egg_group", "egg_group_name", "egg_group_id"],
} as const satisfies Record<keyof CatalogNames, readonly [string, string, string]>;

/** Noms anglais (pour rapprocher ceux de la ROM) et français d'une table du catalogue. */
async function selectNames(db: Db, [table, names, key]: readonly [string, string, string]) {
  const result = await db.execute<CatalogName>(
    sql.raw(`
      select t.id, t.identifier, coalesce(en.name, t.identifier) as en, fr.name as fr
        from ${table} t
        left join ${names} en on en.${key} = t.id and en.language = 'en'
        left join ${names} fr on fr.${key} = t.id and fr.language = 'fr'
       order by t.id`),
  );
  return result.rows;
}

/** Variétés non par défaut (formes régionales, Méga…), avec types et statistiques actuels. */
async function selectVarieties(db: Db) {
  const result = await db.execute<CatalogVariety>(
    sql.raw(`
      select p.id, p.identifier, p.species_id as "speciesId",
             coalesce((select array_agg(t.identifier order by pt.slot)
                         from pokemon_type pt join type t on t.id = pt.type_id
                        where pt.pokemon_id = p.id and pt.generation_id = ${LATEST_GENERATION}), '{}') as types,
             coalesce((select array_agg(ps.base_stat order by ps.stat_id)
                         from pokemon_stat ps
                        where ps.pokemon_id = p.id and ps.generation_id = ${LATEST_GENERATION}
                          and ps.stat_id <= 6), '{}') as stats
        from pokemon p
       where not p.is_default`),
  );
  return result.rows;
}

async function loadCatalog(db: Db): Promise<Catalog> {
  const keys = Object.keys(NAME_TABLES) as (keyof typeof NAME_TABLES)[];
  const [varieties, ...rows] = await Promise.all([
    selectVarieties(db),
    ...keys.map((key) => selectNames(db, NAME_TABLES[key])),
  ]);
  return {
    ...(Object.fromEntries(keys.map((key, index) => [key, rows[index]])) as CatalogNames),
    varieties,
  };
}

/**
 * Modèles déjà construits, par jeu. Un import remplace la ligne et change
 * `imported_at` : la requête suivante le voit et reconstruit le modèle. Le coût
 * par requête se limite à lire cette date.
 */
const cache = new Map<string, { importedAt: number; model: Promise<DexModel> }>();

export async function listCustomDexes(db: Db) {
  return db
    .select({ slug: customDex.slug, title: customDex.title, importedAt: customDex.importedAt })
    .from(customDex)
    .orderBy(asc(customDex.title));
}

export async function loadCustomDex(db: Db, slug: string): Promise<DexModel | null> {
  const [row] = await db
    .select({ importedAt: customDex.importedAt })
    .from(customDex)
    .where(eq(customDex.slug, slug))
    .limit(1);
  if (!row) {
    cache.delete(slug);
    return null;
  }

  const importedAt = row.importedAt.getTime();
  const cached = cache.get(slug);
  if (cached?.importedAt === importedAt) return cached.model;

  const model = (async () => {
    const [[document], catalog] = await Promise.all([
      db.select({ data: customDex.data }).from(customDex).where(eq(customDex.slug, slug)),
      loadCatalog(db),
    ]);
    if (!document) throw new Error(`Pokédex ${slug} introuvable.`);
    return buildDexModel(document.data as CustomDexSource, catalog);
  })();
  cache.set(slug, { importedAt, model });
  // Un échec ne doit pas rester en cache : la requête suivante réessaiera.
  model.catch(() => cache.delete(slug));
  return model;
}
