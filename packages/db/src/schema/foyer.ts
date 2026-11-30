import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { user } from "./auth";

/**
 * Sauvegarde du Foyer, un document par membre. L'état complet est stocké en JSON :
 * il est petit (quelques Ko), toujours lu et écrit d'un bloc, et son format est
 * versionné par le jeu lui-même (`state.version`).
 */
export const foyerSave = pgTable("foyer_save", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  state: jsonb("state").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
