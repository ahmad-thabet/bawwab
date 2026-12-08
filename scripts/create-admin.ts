/**
 * Backup path for creating an admin without the /setup page
 * (plan section 10, step 5).
 *
 * Usage: pnpm create-admin -- --email a@b.c --password secret123 --name "Admin"
 * Reads DATABASE_URL and AUTH_SECRET from .env.local / .env.
 */
import { config } from "dotenv";

config({ path: ".env.local" });
config();

async function main() {
  const args = process.argv.slice(2);
  const read = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const email = read("--email");
  const password = read("--password");
  const name = read("--name") ?? "Admin";
  if (!email || !password) {
    console.error("Usage: pnpm create-admin -- --email a@b.c --password secret123 --name \"Admin\"");
    process.exit(1);
  }
  const { createAdminUser } = await import("../src/server/services/setup");
  await createAdminUser({ name, email, password });
  console.log(`Admin created: ${email}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
