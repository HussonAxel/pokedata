import { ability, item, move } from "@pokedata/db/schema/catalog";
import { drizzle } from "drizzle-orm/node-postgres";
import { describe, expect, it } from "vite-plus/test";

import { abilityDescription } from "./ability-description";
import { itemDescription, moveDescription } from "./flavor-text";

describe("Descriptions du catalogue sans jointure externe", () => {
  const db = drizzle.mock();

  it.each([
    { table: item, description: itemDescription(item.id, "fr", 9), name: "item" },
    { table: ability, description: abilityDescription("fr", 9), name: "ability" },
    { table: move, description: moveDescription(move.id, "fr", 9), name: "move" },
  ])("relie le texte à la bonne ligne de $name", ({ table, description, name }) => {
    const { sql } = db.select({ description }).from(table).toSQL();

    expect(sql).toContain(`"${name}_id" = "${name}"."id"`);
  });
});
