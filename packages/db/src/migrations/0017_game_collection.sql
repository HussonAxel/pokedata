CREATE TABLE "game_caught_pokemon" (
	"user_id" text NOT NULL,
	"version_group_id" integer NOT NULL,
	"pokemon_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "game_caught_pokemon_user_id_version_group_id_pokemon_id_pk" PRIMARY KEY("user_id","version_group_id","pokemon_id")
);
--> statement-breakpoint
ALTER TABLE "game_caught_pokemon" ADD CONSTRAINT "game_caught_pokemon_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;