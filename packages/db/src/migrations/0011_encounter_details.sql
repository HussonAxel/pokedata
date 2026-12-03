CREATE TABLE "encounter_condition" (
	"encounter_id" integer NOT NULL,
	"value_id" integer NOT NULL,
	CONSTRAINT "encounter_condition_encounter_id_value_id_pk" PRIMARY KEY("encounter_id","value_id")
);
--> statement-breakpoint
CREATE TABLE "encounter_condition_value" (
	"id" integer PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"identifier" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "encounter_condition_value_name" (
	"value_id" integer NOT NULL,
	"language" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "encounter_condition_value_name_value_id_language_pk" PRIMARY KEY("value_id","language")
);
--> statement-breakpoint
CREATE TABLE "encounter_method_name" (
	"method_id" integer NOT NULL,
	"language" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "encounter_method_name_method_id_language_pk" PRIMARY KEY("method_id","language")
);
--> statement-breakpoint
CREATE TABLE "location_area_name" (
	"location_area_id" integer NOT NULL,
	"language" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "location_area_name_location_area_id_language_pk" PRIMARY KEY("location_area_id","language")
);
--> statement-breakpoint
ALTER TABLE "encounter_condition" ADD CONSTRAINT "encounter_condition_encounter_id_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "public"."encounter"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encounter_condition" ADD CONSTRAINT "encounter_condition_value_id_encounter_condition_value_id_fk" FOREIGN KEY ("value_id") REFERENCES "public"."encounter_condition_value"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encounter_condition_value_name" ADD CONSTRAINT "encounter_condition_value_name_value_id_encounter_condition_value_id_fk" FOREIGN KEY ("value_id") REFERENCES "public"."encounter_condition_value"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "location_area_name" ADD CONSTRAINT "location_area_name_location_area_id_location_area_id_fk" FOREIGN KEY ("location_area_id") REFERENCES "public"."location_area"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "encounter_location_area_idx" ON "encounter" USING btree ("location_area_id");