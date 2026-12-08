import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

/**
 * Lazy singleton. Throws when DATABASE_URL is missing so callers can
 * decide how to degrade (the health route reports 503).
 *
 * Uses the node-postgres driver, which works against both a plain
 * Postgres (local dev, CI) and Neon's pooled endpoint (production).
 */
let cached: { db: Db; pool: Pool } | null = null;

export function getDb(): Db {
  if (cached) return cached.db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString: url, max: 1 });
  cached = { db: drizzle(pool, { schema }), pool };
  return cached.db;
}

export { schema };
