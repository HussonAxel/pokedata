CREATE TABLE "ability_effect" (
	"ability_id" integer NOT NULL,
	"language" text NOT NULL,
	"short_effect" text NOT NULL,
	"effect" text NOT NULL,
	CONSTRAINT "ability_effect_ability_id_language_pk" PRIMARY KEY("ability_id","language")
);
--> statement-breakpoint
CREATE TABLE "move_effect" (
	"move_id" integer NOT NULL,
	"language" text NOT NULL,
	"short_effect" text NOT NULL,
	"effect" text NOT NULL,
	CONSTRAINT "move_effect_move_id_language_pk" PRIMARY KEY("move_id","language")
);
--> statement-breakpoint
CREATE TABLE "pokemon_form_name" (
	"form_id" integer NOT NULL,
	"language" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "pokemon_form_name_form_id_language_pk" PRIMARY KEY("form_id","language")
);
--> statement-breakpoint
CREATE TABLE "pokemon_name" (
	"pokemon_id" integer NOT NULL,
	"language" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "pokemon_name_pokemon_id_language_pk" PRIMARY KEY("pokemon_id","language")
);
--> statement-breakpoint
CREATE TABLE "region" (
	"id" integer PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "region_name" (
	"region_id" integer NOT NULL,
	"language" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "region_name_region_id_language_pk" PRIMARY KEY("region_id","language")
);
--> statement-breakpoint
ALTER TABLE "location" ADD COLUMN "region_id" integer;--> statement-breakpoint
ALTER TABLE "ability_effect" ADD CONSTRAINT "ability_effect_ability_id_ability_id_fk" FOREIGN KEY ("ability_id") REFERENCES "public"."ability"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "move_effect" ADD CONSTRAINT "move_effect_move_id_move_id_fk" FOREIGN KEY ("move_id") REFERENCES "public"."move"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pokemon_form_name" ADD CONSTRAINT "pokemon_form_name_form_id_pokemon_form_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."pokemon_form"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pokemon_name" ADD CONSTRAINT "pokemon_name_pokemon_id_pokemon_id_fk" FOREIGN KEY ("pokemon_id") REFERENCES "public"."pokemon"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "region_name" ADD CONSTRAINT "region_name_region_id_region_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."region"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "location" ADD CONSTRAINT "location_region_id_region_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."region"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pokemon_move_lookup_idx" ON "pokemon_move" USING btree ("move_id","version_group_id");--> statement-breakpoint
-- Remplissage provisoire à partir des noms d'espèces : les listes lisent `pokemon_name` et
-- resteraient vides entre la migration et `pnpm ingest:transform`, qui pose les vrais noms.
INSERT INTO "pokemon_name" ("pokemon_id", "language", "name")
SELECT p."id", sn."language",
       CASE WHEN p."is_default" THEN sn."name"
            ELSE sn."name" || ' (' || replace(replace(p."identifier", s."identifier" || '-', ''), '-', ' ') || ')'
       END
FROM "pokemon" p
JOIN "species" s ON s."id" = p."species_id"
JOIN "species_name" sn ON sn."species_id" = s."id" AND sn."language" IN ('fr', 'en');
