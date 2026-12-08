import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createAdminUser } from "@/server/services/setup";
import { createEvent } from "@/server/services/events";
import {
  getPublishedBySlug,
  publishEvent,
  unpublishEvent,
} from "@/server/services/publish";
import { grantTestPackage } from "./helpers";

let ownerId: string;

beforeAll(async () => {
  process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";
  await createAdminUser({
    name: "Publisher",
    email: `publisher-${Date.now()}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  ownerId = users.find((u) => u.name === "Publisher")!.id;
  await grantTestPackage(ownerId);
});

const fullContent = {
  couple_names: "Layla & Omar",
  date: "2026-06-20",
  venue: "Grand Hall",
};

describe("publish flow", () => {
  it("blocks publishing incomplete content", async () => {
    const created = await createEvent({
      ownerId,
      templateKey: "wedding-classic",
      title: "incomplete",
      locale: "en",
    });
    if (!created.ok) throw new Error("setup failed");
    const result = await publishEvent(created.event.id, ownerId);
    expect(result).toEqual({ ok: false, error: "invalid_content" });
  });

  it("publishes valid content and resolves by slug; drafts stay hidden", async () => {
    const created = await createEvent({
      ownerId,
      templateKey: "wedding-classic",
      title: "complete",
      locale: "ar",
    });
    if (!created.ok) throw new Error("setup failed");
    const { updateEvent } = await import("@/server/services/events");
    await updateEvent({ id: created.event.id, ownerId, content: fullContent });

    // Drafts are invisible on the public route.
    expect(await getPublishedBySlug(created.event.slug)).toBeNull();

    const published = await publishEvent(created.event.id, ownerId);
    expect(published.ok).toBe(true);

    const resolved = await getPublishedBySlug(created.event.slug);
    expect(resolved?.event.id).toBe(created.event.id);
    expect(resolved?.event.locale).toBe("ar");
    expect(resolved?.content.couple_names).toBe("Layla & Omar");

    // Wrong slugs are indistinguishable from drafts.
    expect(await getPublishedBySlug("no-such-slug")).toBeNull();

    // Unpublish hides it again.
    const unpublished = await unpublishEvent(created.event.id, ownerId);
    expect(unpublished.ok).toBe(true);
    expect(await getPublishedBySlug(created.event.slug)).toBeNull();
  });

  it("cannot publish someone else's event", async () => {
    const created = await createEvent({
      ownerId,
      templateKey: "wedding-classic",
      title: "not yours",
      locale: "en",
    });
    if (!created.ok) throw new Error("setup failed");
    const result = await publishEvent(created.event.id, "someone-else");
    expect(result).toEqual({ ok: false, error: "not_found" });
  });
});
