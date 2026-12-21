CREATE TABLE "move_stat" (
	"move_id" integer NOT NULL,
	"version_group_id" integer NOT NULL,
	"type_id" integer NOT NULL,
	"power" integer,
	"pp" integer,
	"accuracy" integer,
	"priority" integer,
	"effect_chance" integer,
	"damage_class" text,
	CONSTRAINT "move_stat_move_id_version_group_id_pk" PRIMARY KEY("move_id","version_group_id")
);
--> statement-breakpoint
ALTER TABLE "move_stat" ADD CONSTRAINT "move_stat_move_id_move_id_fk" FOREIGN KEY ("move_id") REFERENCES "public"."move"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "move_stat" ADD CONSTRAINT "move_stat_version_group_id_version_group_id_fk" FOREIGN KEY ("version_group_id") REFERENCES "public"."version_group"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "move_stat" ADD CONSTRAINT "move_stat_type_id_type_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "move_stat_lookup_idx" ON "move_stat" USING btree ("version_group_id","type_id");--> statement-breakpoint
-- Remplissage provisoire avec les valeurs actuelles : les pages d'attaques restent
-- servies entre la migration et `pnpm ingest:transform`, qui pose les valeurs historiques.
INSERT INTO "move_stat" ("move_id", "version_group_id", "type_id", "power", "pp", "accuracy", "priority", "effect_chance", "damage_class")
SELECT m."id", vg."id", m."type_id", m."power", m."pp", m."accuracy", m."priority", m."effect_chance", m."damage_class"
FROM "move" m
JOIN "version_group" vg ON vg."generation_id" >= m."generation_id"
WHERE m."type_id" IS NOT NULL;--> statement-breakpoint
-- Les talents déjà importés sont ceux de la dernière génération. Une seule ligne par
-- emplacement jusqu'à la transformation : l'ancienne version du site, encore en ligne
-- pendant le déploiement, ne filtre pas par génération et afficherait des doublons.
ALTER TABLE "pokemon_ability" ADD COLUMN "generation_id" integer;--> statement-breakpoint
UPDATE "pokemon_ability" SET "generation_id" = (SELECT max("id") FROM "generation");--> statement-breakpoint
ALTER TABLE "pokemon_ability" ALTER COLUMN "generation_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "pokemon_ability" DROP CONSTRAINT "pokemon_ability_pokemon_id_ability_id_pk";--> statement-breakpoint
ALTER TABLE "pokemon_ability" ADD CONSTRAINT "pokemon_ability_pokemon_id_generation_id_slot_pk" PRIMARY KEY("pokemon_id","generation_id","slot");--> statement-breakpoint
ALTER TABLE "pokemon_ability" ADD CONSTRAINT "pokemon_ability_generation_id_generation_id_fk" FOREIGN KEY ("generation_id") REFERENCES "public"."generation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pokemon_ability_lookup_idx" ON "pokemon_ability" USING btree ("ability_id","generation_id");--> statement-breakpoint
ALTER TABLE "pokemon_move" DROP CONSTRAINT "pokemon_move_pokemon_id_version_group_id_move_id_method_id_pk";--> statement-breakpoint
ALTER TABLE "pokemon_move" ADD CONSTRAINT "pokemon_move_pokemon_id_version_group_id_move_id_method_id_level_pk" PRIMARY KEY("pokemon_id","version_group_id","move_id","method_id","level");
