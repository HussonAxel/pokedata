CREATE TABLE "competitive_format" (
	"id" text PRIMARY KEY NOT NULL,
	"generation_id" integer NOT NULL,
	"mode" text NOT NULL,
	"name" text NOT NULL,
	"order" integer NOT NULL,
	"battles" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "format_pokemon" (
	"format_id" text NOT NULL,
	"pokemon_id" integer NOT NULL,
	"rank" integer NOT NULL,
	"usage" real NOT NULL,
	"lead" real,
	"abilities" jsonb NOT NULL,
	"items" jsonb NOT NULL,
	"moves" jsonb NOT NULL,
	"tera_types" jsonb NOT NULL,
	"spreads" jsonb NOT NULL,
	"teammates" jsonb NOT NULL,
	"counters" jsonb NOT NULL,
	"sets" jsonb NOT NULL,
	CONSTRAINT "format_pokemon_format_id_pokemon_id_pk" PRIMARY KEY("format_id","pokemon_id")
);
--> statement-breakpoint
ALTER TABLE "format_pokemon" ADD CONSTRAINT "format_pokemon_format_id_competitive_format_id_fk" FOREIGN KEY ("format_id") REFERENCES "public"."competitive_format"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "format_pokemon_pokemon_idx" ON "format_pokemon" USING btree ("pokemon_id");