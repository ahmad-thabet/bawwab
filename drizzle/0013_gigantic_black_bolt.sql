CREATE TABLE "event_open_daily" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"day" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "event_open_daily_event_day_uniq" UNIQUE("event_id","day")
);
--> statement-breakpoint
ALTER TABLE "event_open_daily" ADD CONSTRAINT "event_open_daily_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_open_daily_event_id_idx" ON "event_open_daily" USING btree ("event_id");