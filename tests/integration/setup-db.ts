import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

/**
 * Per-worker isolated database: each integration test file gets its own
 * freshly migrated database (bawwab_test_w<pool id>), so parallel files
 * never see each other's rows.
 */
export default async function setupDb() {
  const baseUrl = process.env.DATABASE_URL;
  if (!baseUrl) throw new Error("DATABASE_URL is required for integration tests");
  const poolId = (process.env.VITEST_POOL_ID ?? "1").replace(/[^a-z0-9]/gi, "");
  const dbName = `bawwab_test_w${poolId}`;

  const maintenance = new Client({
    connectionString: new URL("/postgres", baseUrl).toString(),
  });
  await maintenance.connect();
  await maintenance.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
  await maintenance.query(`CREATE DATABASE ${dbName}`);
  await maintenance.end();

  const url = new URL(baseUrl);
  url.pathname = `/${dbName}`;
  process.env.DATABASE_URL = url.toString();

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  await client.end();
}

await setupDb();
