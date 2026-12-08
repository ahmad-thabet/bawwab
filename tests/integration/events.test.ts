import { randomUUID } from "node:crypto";

import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createAdminUser } from "@/server/services/setup";
import {
  createEvent,
  deleteEvent,
  getEvent,
  listEvents,
  updateEvent,
} from "@/server/services/events";
import { grantTestPackage } from "./helpers";

let ownerId: string;
let otherId: string;

beforeAll(async () => {
  process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";
  const stamp = Date.now();
  await createAdminUser({
    name: "Owner",
    email: `owner-${stamp}@example.com`,
    password: "password-123",
  });
  await createAdminUser({
    name: "Other",
    email: `other-${stamp}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  ownerId = users.find((u) => u.name === "Owner")!.id;
  otherId = users.find((u) => u.name === "Other")!.id;
  await grantTestPackage(ownerId);
  await grantTestPackage(otherId);
});

describe("events service", () => {
  it("creates a draft with template defaults", async () => {
    const result = await createEvent({
      ownerId,
      templateKey: "wedding-classic",
      title: "  Layla & Omar  ",
      locale: "en",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.event.status).toBe("draft");
    expect(result.event.title).toBe("Layla & Omar");
    const content = JSON.parse(result.event.content);
    expect(content.accent_color).toBe("#8c6d4f");
  });

  it("rejects an unknown template", async () => {
    const result = await createEvent({
      ownerId,
      templateKey: "nope",
      title: "x",
      locale: "en",
    });
    expect(result.ok).toBe(false);
  });

  it("validates content on save", async () => {
    const created = await createEvent({
      ownerId,
      templateKey: "wedding-classic",
      title: "t",
      locale: "en",
    });
    if (!created.ok) throw new Error("setup failed");
    const bad = await updateEvent({
      id: created.event.id,
      ownerId,
      content: { couple_names: "x", date: "not-a-date" },
    });
    expect(bad).toEqual({ ok: false, error: "invalid_content" });
    const good = await updateEvent({
      id: created.event.id,
      ownerId,
      content: {
        couple_names: "Layla & Omar",
        date: "2026-06-20",
        venue: "Grand Hall",
      },
    });
    expect(good.ok).toBe(true);
  });

  it("scopes events by owner", async () => {
    const created = await createEvent({
      ownerId,
      templateKey: "wedding-classic",
      title: "private",
      locale: "en",
    });
    if (!created.ok) throw new Error("setup failed");
    expect(await getEvent(created.event.id, otherId)).toBeNull();
    expect(await getEvent(created.event.id, randomUUID())).toBeNull();
    const otherList = await listEvents(otherId);
    expect(otherList.find((e) => e.id === created.event.id)).toBeUndefined();
    expect(await updateEvent({ id: created.event.id, ownerId: otherId, title: "hack" }))
      .toEqual({ ok: false, error: "not_found" });
    expect(await deleteEvent(created.event.id, otherId)).toBe(false);
    expect(await deleteEvent(created.event.id, ownerId)).toBe(true);
  });
});
