import { execSync } from "node:child_process";

// Vercel build entry point. Order matters (v0.12.1):
//
// 1. Build first. If the build fails, nothing has touched the database.
// 2. Migrate second, when a connection string is present (the Neon integration
//    sets it). `drizzle-kit migrate` applies all pending migrations in one
//    transaction, so a failed migration leaves the schema as it was and the
//    deploy fails instead of going live half-migrated.
//
// The build itself never reads the database (pages are rendered per request),
// so it does not need the new schema. Migrations only add tables and columns,
// so the previous deployment keeps working in the short gap before the new one
// goes live. The first deploy before Neon is connected still succeeds.
execSync("pnpm build", { stdio: "inherit" });

if (process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL) {
  console.log("Build succeeded. Running database migrations...");
  execSync("pnpm db:migrate", { stdio: "inherit" });
} else {
  console.log("No DATABASE_URL set, skipping migrations.");
}
