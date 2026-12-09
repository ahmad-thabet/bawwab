CREATE TABLE "guest_group" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guest" ADD COLUMN "max_party" integer;--> statement-breakpoint
ALTER TABLE "guest" ADD COLUMN "sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "guest_group" ADD CONSTRAINT "guest_group_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "guest_group_event_name_idx" ON "guest_group" USING btree ("event_id","name");--> statement-breakpoint
INSERT INTO "guest_group" ("id", "event_id", "name")
SELECT gen_random_uuid()::text, "event_id", "group" FROM "guest"
WHERE "group" IS NOT NULL AND "group" <> ''
GROUP BY "event_id", "group";
