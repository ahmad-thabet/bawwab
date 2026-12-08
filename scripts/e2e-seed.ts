/** Seeds a published EN invite and a draft invite for the smoke e2e. */
export default async function seed() {
  process.env.AUTH_SECRET ||= "e2e-secret-e2e-secret-e2e-secret";
  const { createAdminUser } = await import("../src/server/services/setup");
  const { createEvent, updateEvent } = await import("../src/server/services/events");
  const { publishEvent } = await import("../src/server/services/publish");
  const { getDb, schema } = await import("../src/server/db");
  const stamp = Date.now();
  await createAdminUser({
    name: "E2E",
    email: `e2e-${stamp}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  const owner = users.find((u) => u.name === "E2E")!;
  const pub = await createEvent({
    ownerId: owner.id,
    templateKey: "wedding-classic",
    title: "E2E Wedding",
    locale: "en",
  });
  if (!pub.ok) throw new Error("create failed");
  await updateEvent({
    id: pub.event.id,
    ownerId: owner.id,
    content: { couple_names: "Layla & Omar", date: "2026-06-20", venue: "Hall" },
  });
  await publishEvent(pub.event.id, owner.id);
  const draft = await createEvent({
    ownerId: owner.id,
    templateKey: "wedding-classic",
    title: "E2E Draft",
    locale: "en",
  });
  if (!draft.ok) throw new Error("draft create failed");
  return { slug: pub.event.slug, draftSlug: draft.event.slug };
}
