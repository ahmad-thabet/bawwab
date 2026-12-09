CREATE TABLE "checkin" (
	"id" text PRIMARY KEY NOT NULL,
	"guest_id" text NOT NULL,
	"event_id" text NOT NULL,
	"arrived" integer DEFAULT 1 NOT NULL,
	"checked_in_at" timestamp with time zone NOT NULL,
	CONSTRAINT "checkin_guest_id_unique" UNIQUE("guest_id")
);
--> statement-breakpoint
CREATE TABLE "door_link" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "door_link_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "checkin" ADD CONSTRAINT "checkin_guest_id_guest_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guest"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkin" ADD CONSTRAINT "checkin_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "door_link" ADD CONSTRAINT "door_link_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "checkin_event_idx" ON "checkin" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "door_link_event_idx" ON "door_link" USING btree ("event_id");