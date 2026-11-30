CREATE TABLE "custom_dex" (
	"slug" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"data" jsonb NOT NULL,
	"source_sha256" text NOT NULL,
	"imported_at" timestamp DEFAULT now() NOT NULL
);
