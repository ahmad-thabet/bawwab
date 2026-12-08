/**
 * Seeds demo data for a fresh deployment or fork: a demo admin, a demo
 * client with one published English wedding invitation (with guests who
 * have personal links) and one published Arabic birthday invitation.
 *
 * Usage: pnpm db:seed
 * Reads DATABASE_URL and AUTH_SECRET from .env.local / .env.
 */
import { config } from "dotenv";

config({ path: ".env.local" });
config();

async function main() {
  process.env.AUTH_SECRET ||= "demo-secret-demo-secret-demo-secret";
  const { getDb, schema } = await import("../src/server/db");
  const { createAdminUser } = await import("../src/server/services/setup");
  const { createClient } = await import("../src/server/services/admin");
  const { createEvent, updateEvent } = await import(
    "../src/server/services/events"
  );
  const { publishEvent } = await import("../src/server/services/publish");
  const { addGuests } = await import("../src/server/services/guests");
  const { createPackage, assignPackage } = await import(
    "../src/server/services/packages"
  );

  const stamp = Date.now();
  await createAdminUser({
    name: "Demo Admin",
    email: `admin-${stamp}@demo.bawwab`,
    password: "demo-password-123",
  });
  const users = await getDb().select().from(schema.user);
  const admin = users.find((u) => u.name === "Demo Admin")!;

  const client = await createClient(admin.id, {
    name: "Demo Client",
    email: `client-${stamp}@demo.bawwab`,
    password: "demo-password-123",
  });
  if (!client.ok || !client.user) throw new Error("client seed failed");

  // Roomy demo package so the demo client is not on the Free limits.
  const pkg = await createPackage({
    name: `demo-${stamp}`,
    maxEvents: 100,
    maxGuestsPerEvent: 500,
    allowedTemplates: ["wedding-classic", "birthday-fun"],
    personalLinks: true,
    csvImport: true,
  });
  await assignPackage(client.user.id, pkg.id);

  const wedding = await createEvent({
    ownerId: client.user.id,
    templateKey: "wedding-classic",
    title: "Layla & Omar",
    locale: "en",
  });
  if (!wedding.ok) throw new Error("wedding seed failed");
  await updateEvent({
    id: wedding.event.id,
    ownerId: client.user.id,
    content: {
      couple_names: "Layla & Omar",
      date: "2026-06-20",
      venue: "Grand Hall",
    },
  });
  await publishEvent(wedding.event.id, client.user.id);
  await addGuests(wedding.event.id, client.user.id, [
    { name: "Aunt Maryam", group: "Family" },
    { name: "Khalid", group: "Friends" },
    { name: "Sara", group: "Friends" },
  ]);

  const birthday = await createEvent({
    ownerId: client.user.id,
    templateKey: "birthday-fun",
    title: "حفلة عيد ميلاد",
    locale: "ar",
  });
  if (!birthday.ok) throw new Error("birthday seed failed");
  await updateEvent({
    id: birthday.event.id,
    ownerId: client.user.id,
    content: {
      celebrant_name: "يوسف",
      date: "2026-07-15",
      venue: "قاعة الياسمين",
    },
  });
  await publishEvent(birthday.event.id, client.user.id);

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  console.log("Demo data seeded:");
  console.log(`  admin:  admin-${stamp}@demo.bawwab / demo-password-123`);
  console.log(`  client: client-${stamp}@demo.bawwab / demo-password-123`);
  console.log(`  invitation: ${appUrl}/i/${wedding.event.slug}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
