CREATE TABLE "machine" (
	"item_id" integer NOT NULL,
	"version_group_id" integer NOT NULL,
	"move_id" integer NOT NULL,
	CONSTRAINT "machine_item_id_version_group_id_pk" PRIMARY KEY("item_id","version_group_id")
);
--> statement-breakpoint
ALTER TABLE "machine" ADD CONSTRAINT "machine_item_id_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."item"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "machine" ADD CONSTRAINT "machine_version_group_id_version_group_id_fk" FOREIGN KEY ("version_group_id") REFERENCES "public"."version_group"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "machine" ADD CONSTRAINT "machine_move_id_move_id_fk" FOREIGN KEY ("move_id") REFERENCES "public"."move"("id") ON DELETE no action ON UPDATE no action;