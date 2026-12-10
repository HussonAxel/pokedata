CREATE TABLE "pokedex" (
	"id" integer PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"is_main_series" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pokedex_entry" (
	"pokedex_id" integer NOT NULL,
	"species_id" integer NOT NULL,
	"number" integer NOT NULL,
	CONSTRAINT "pokedex_entry_pokedex_id_species_id_pk" PRIMARY KEY("pokedex_id","species_id")
);
--> statement-breakpoint
CREATE TABLE "pokedex_name" (
	"pokedex_id" integer NOT NULL,
	"language" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	CONSTRAINT "pokedex_name_pokedex_id_language_pk" PRIMARY KEY("pokedex_id","language")
);
--> statement-breakpoint
CREATE TABLE "pokedex_version_group" (
	"pokedex_id" integer NOT NULL,
	"version_group_id" integer NOT NULL,
	CONSTRAINT "pokedex_version_group_pokedex_id_version_group_id_pk" PRIMARY KEY("pokedex_id","version_group_id")
);
--> statement-breakpoint
ALTER TABLE "pokedex_entry" ADD CONSTRAINT "pokedex_entry_pokedex_id_pokedex_id_fk" FOREIGN KEY ("pokedex_id") REFERENCES "public"."pokedex"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pokedex_entry" ADD CONSTRAINT "pokedex_entry_species_id_species_id_fk" FOREIGN KEY ("species_id") REFERENCES "public"."species"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pokedex_name" ADD CONSTRAINT "pokedex_name_pokedex_id_pokedex_id_fk" FOREIGN KEY ("pokedex_id") REFERENCES "public"."pokedex"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pokedex_version_group" ADD CONSTRAINT "pokedex_version_group_pokedex_id_pokedex_id_fk" FOREIGN KEY ("pokedex_id") REFERENCES "public"."pokedex"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pokedex_version_group" ADD CONSTRAINT "pokedex_version_group_version_group_id_version_group_id_fk" FOREIGN KEY ("version_group_id") REFERENCES "public"."version_group"("id") ON DELETE no action ON UPDATE no action;