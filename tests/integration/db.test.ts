import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getDb } from "@/server/db";

// Runs in CI against a fresh Postgres service with migrations applied.
describe("database", () => {
  it("answers a trivial query", async () => {
    const result = await getDb().execute(sql`select 1 as one`);
    expect(result.rows[0]?.one).toBe(1);
  });

  it("has the site_setting table migrated", async () => {
    const result = await getDb().execute(
      sql`select key, value from site_setting`,
    );
    // Migration 0005 seeds the default Free package pointer (plan M8).
    expect(result.rows).toEqual([
      { key: "default_package_id", value: "pkg_default_free" },
    ]);
  });
});
