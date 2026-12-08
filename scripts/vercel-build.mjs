import { execSync } from "node:child_process";

// Vercel build entry point: run database migrations when an unpooled
// connection string is present (it is set by the Neon integration), then
// build. The first deploy before Neon is connected still succeeds.
if (process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL) {
  console.log("Running database migrations...");
  execSync("pnpm db:migrate", { stdio: "inherit" });
} else {
  console.log("No DATABASE_URL set, skipping migrations.");
}
execSync("pnpm build", { stdio: "inherit" });
