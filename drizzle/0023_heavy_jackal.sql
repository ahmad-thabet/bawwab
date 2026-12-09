CREATE TABLE "payment_method" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name_en" text NOT NULL,
	"name_ar" text NOT NULL,
	"instructions_en" text DEFAULT '' NOT NULL,
	"instructions_ar" text DEFAULT '' NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_submission" (
	"id" text PRIMARY KEY NOT NULL,
	"invoice_id" text NOT NULL,
	"user_id" text NOT NULL,
	"method_id" text,
	"reference" text,
	"receipt_url" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"reject_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "reference" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "due_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "reminded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payment_submission" ADD CONSTRAINT "payment_submission_invoice_id_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoice"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_submission" ADD CONSTRAINT "payment_submission_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_submission" ADD CONSTRAINT "payment_submission_method_id_payment_method_id_fk" FOREIGN KEY ("method_id") REFERENCES "public"."payment_method"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payment_submission_status_idx" ON "payment_submission" USING btree ("status");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_reference_unique" UNIQUE("reference");--> statement-breakpoint
UPDATE "invoice" SET "reference" = 'BW-' || lpad("number"::text, 4, '0') || '-' || upper(substr(md5("id"), 1, 4)) WHERE "reference" IS NULL;--> statement-breakpoint
UPDATE "invoice" SET "due_at" = "created_at" + interval '14 days' WHERE "due_at" IS NULL;
