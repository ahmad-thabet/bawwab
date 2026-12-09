CREATE TABLE "email_send" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"guest_id" text NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guest" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "guest" ADD COLUMN "remind_opt_in" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "package" ADD COLUMN "max_emails_per_day" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "email_send" ADD CONSTRAINT "email_send_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_send" ADD CONSTRAINT "email_send_guest_id_guest_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guest"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "email_send_owner_day_idx" ON "email_send" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "email_send_guest_idx" ON "email_send" USING btree ("guest_id");