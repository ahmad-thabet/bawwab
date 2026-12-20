/** Local device-test fixture. Do not point this at a shared or production database. */
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";

async function main() {
  const database = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(database.hostname) || database.pathname !== "/bawwab_fixture") {
    throw new Error("Use a disposable loopback Postgres database named bawwab_fixture.");
  }
  if (process.env.RESEND_API_KEY || process.env.SMTP_URL || process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("The door fixture must run with external providers disabled.");
  }
  const { getDb, schema } = await import("../src/server/db");
  const { createAdminUser } = await import("../src/server/services/setup");
  const { createClient, clearMustChangePassword } = await import("../src/server/services/admin");
  const { createPackage, assignPackage } = await import("../src/server/services/packages");
  const { createEvent, updateEvent } = await import("../src/server/services/events");
  const { publishEvent } = await import("../src/server/services/publish");
  const { addGuests } = await import("../src/server/services/guests");
  const { createDoorLink } = await import("../src/server/services/checkin");
  const run = randomUUID();
  const password = randomUUID();
  const adminEmail = `admin-${run}@example.invalid`;
  const clientEmail = `client-${run}@example.invalid`;
  await createAdminUser({ name: "Fixture Admin", email: adminEmail, password });
  const [admin] = await getDb().select().from(schema.user).where(eq(schema.user.email, adminEmail));
  const client = await createClient(admin.id, { name: "Fixture Client", email: clientEmail, password });
  if (!client.ok || !client.user) throw new Error("Client fixture failed.");
  const ownerId = client.user.id;
  await clearMustChangePassword(ownerId);
  const pkg = await createPackage({ name: `Fixture ${run}`, maxEvents: 2, maxGuestsPerEvent: 50, allowedTemplates: ["wedding-classic"], personalLinks: true, csvImport: true, rsvp: true });
  await assignPackage(ownerId, pkg.id);
  const origin = process.env.APP_URL ?? "http://localhost:3100";
  const date = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  for (const locale of ["en", "ar"] as const) {
    const created = await createEvent({ ownerId, templateKey: "wedding-classic", title: locale === "ar" ? "فعالية تجريبية" : "Test Event", locale });
    if (!created.ok) throw new Error("Event fixture failed.");
    const eventId = created.event.id;
    const updated = await updateEvent({ id: eventId, ownerId, rsvpEnabled: true, timeZone: "Asia/Hebron", content: { couple_names: locale === "ar" ? "ضيف تجريبي و Test Guest" : "Test Hosts", date, venue: "Fixture Hall" } });
    if (!updated.ok || !(await publishEvent(eventId, ownerId)).ok) throw new Error("Publish fixture failed.");
    const guests = await addGuests(eventId, ownerId, Array.from({ length: 50 }, (_, index) => ({ name: `Test Guest ${String(index + 1).padStart(2, "0")}` })));
    const door = await createDoorLink(eventId, ownerId);
    if (!guests.ok || !guests.guests || !door) throw new Error("Door fixture failed.");
    console.log(`${locale}: invite ${origin}/i/${created.event.slug}\n  guest ${origin}/g/${guests.guests[0].code}\n  door ${origin}/door/${door.token}`);
  }
  console.log(`Disposable local sign-ins: ${adminEmail}, ${clientEmail}. Password: ${password}`);
}

main().then(() => process.exit(0)).catch((error) => {
  console.error(error instanceof Error ? error.message : "Seeding failed.");
  process.exit(1);
});
