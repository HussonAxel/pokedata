ALTER TABLE "pokemon_evolution" ADD COLUMN "gender_id" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "party_species_id" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "party_type_id" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "needs_multiplayer" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "near_special_rock" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "used_move_id" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "minimum_move_count" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "minimum_steps" integer;--> statement-breakpoint
ALTER TABLE "pokemon_evolution" ADD COLUMN "minimum_damage_taken" integer;