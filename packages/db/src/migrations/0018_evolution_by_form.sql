ALTER TABLE "pokemon_evolution" ADD COLUMN "from_pokemon_id" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "to_pokemon_id" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "required_form_id" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "region_id" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "depends_on_nature" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "percentage_chance" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD CONSTRAINT "pokemon_evolution_from_pokemon_id_pokemon_id_fk" FOREIGN KEY ("from_pokemon_id") REFERENCES "public"."pokemon"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD CONSTRAINT "pokemon_evolution_to_pokemon_id_pokemon_id_fk" FOREIGN KEY ("to_pokemon_id") REFERENCES "public"."pokemon"("id") ON DELETE no action ON UPDATE no action;