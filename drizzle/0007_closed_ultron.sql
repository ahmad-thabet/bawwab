CREATE TABLE "rsvp_response" (
	"id" text PRIMARY KEY NOT NULL,
	"guest_id" text NOT NULL,
	"event_id" text NOT NULL,
	"status" text NOT NULL,
	"party_size" integer DEFAULT 1 NOT NULL,
	"note" text,
	"responded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rsvp_response_guest_id_unique" UNIQUE("guest_id")
);
--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "rsvp_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "rsvp_deadline" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "max_party_size" integer;--> statement-breakpoint
ALTER TABLE "package" ADD COLUMN "rsvp" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "rsvp_response" ADD CONSTRAINT "rsvp_response_guest_id_guest_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guest"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rsvp_response" ADD CONSTRAINT "rsvp_response_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rsvp_response_event_id_idx" ON "rsvp_response" USING btree ("event_id");