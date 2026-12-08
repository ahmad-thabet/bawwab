ALTER TABLE "package" ADD COLUMN "description" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "package" ADD COLUMN "price_note" text;--> statement-breakpoint
ALTER TABLE "package" ADD COLUMN "duration_days" integer;--> statement-breakpoint
ALTER TABLE "package" ADD COLUMN "max_total_guests" integer;--> statement-breakpoint
INSERT INTO "package" ("id", "name", "description", "max_events", "max_guests_per_event", "max_total_guests", "allowed_templates", "personal_links", "csv_import") VALUES ('pkg_default_free', 'Free', 'Default package for new clients', 3, 100, NULL, '["wedding-classic","birthday-fun"]', true, true);
--> statement-breakpoint
INSERT INTO "site_setting" ("key", "value") VALUES ('default_package_id', 'pkg_default_free') ON CONFLICT ("key") DO NOTHING;
