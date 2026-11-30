import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Pokédex d'un jeu modifié (ROM hack), un document par jeu. Le contenu est
 * exporté depuis la ROM par un outil externe puis importé tel quel
 * (`pnpm ingest:custom-dex`) : il n'est jamais édité à la main, et sa lecture
 * se fait toujours d'un bloc. Les noms français sont résolus à la lecture
 * contre le catalogue PokéAPI.
 */
export const customDex = pgTable("custom_dex", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  data: jsonb("data").notNull(),
  /** Empreinte de la ROM d'origine, pour savoir de quelle version viennent les données. */
  sourceSha256: text("source_sha256").notNull(),
  importedAt: timestamp("imported_at").defaultNow().notNull(),
});
