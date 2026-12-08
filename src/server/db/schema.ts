import { pgTable, text } from "drizzle-orm/pg-core";

/**
 * Key-value site settings managed by the operator (site name, logo,
 * default language, ...). See docs/plan.md section 9.
 */
export const siteSetting = pgTable("site_setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
