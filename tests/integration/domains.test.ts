import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createAdminUser } from "@/server/services/setup";
import { createEvent, updateEvent } from "@/server/services/events";
import {
  getLatestPublishedForClient,
  getPublishedById,
  publishEvent,
} from "@/server/services/publish";
import {
  addCustomDomain,
  listCustomDomains,
  normalizeHost,
  removeCustomDomain,
  resolveHost,
  verifyCustomDomain,
} from "@/server/services/domains";
import type { VercelClient } from "@/server/vercel";
import { grantTestPackage } from "./helpers";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

/** Stubbed provider: no network, behaves like a configured Vercel. */
function stubVercel(verified = true): VercelClient & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async addDomain(host) {
      calls.push(`add:${host}`);
      return { ok: true };
    },
    async verifyDomain(host) {
      calls.push(`verify:${host}`);
      return { ok: true, verified };
    },
    async removeDomain(host) {
      calls.push(`remove:${host}`);
      return { ok: true };
    },
  };
}

let adminId: string;
let ownerId: string;
let eventId: string;

const fullContent = {
  couple_names: "Layla & Omar",
  date: "2026-06-20",
  venue: "Grand Hall",
};

beforeAll(async () => {
  const stamp = Date.now();
  await createAdminUser({
    name: "DomainAdmin",
    email: `domain-admin-${stamp}@example.com`,
    password: "password-123",
  });
  await createAdminUser({
    name: "DomainOwner",
    email: `domain-owner-${stamp}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  adminId = users.find((u) => u.name === "DomainAdmin")!.id;
  ownerId = users.find((u) => u.name === "DomainOwner")!.id;
  await grantTestPackage(ownerId);
  const created = await createEvent({
    ownerId,
    templateKey: "wedding-classic",
    title: "Domain Event",
    locale: "en",
  });
  if (!created.ok) throw new Error("setup failed");
  eventId = created.event.id;
  await updateEvent({ id: eventId, ownerId, content: fullContent });
  await publishEvent(eventId, ownerId);
});

describe("custom domains", () => {
  it("normalizes and validates hosts", () => {
    expect(normalizeHost("  Invites.Example.COM. ")).toBe("invites.example.com");
    expect(normalizeHost("invites.example.com:443")).toBe("invites.example.com");
    expect(normalizeHost("not a domain")).toBeNull();
    expect(normalizeHost("localhost")).toBeNull();
  });

  it("registers a domain for an event with the stubbed provider", async () => {
    const vercel = stubVercel();
    const result = await addCustomDomain(
      adminId,
      { host: "Invites.Example.com", eventId },
      vercel,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.domain!.host).toBe("invites.example.com");
    expect(result.domain!.verifiedAt).toBeNull();
    expect(vercel.calls).toEqual(["add:invites.example.com"]);
  });

  it("rejects duplicates, bad hosts and ambiguous targets", async () => {
    const dup = await addCustomDomain(
      adminId,
      { host: "invites.example.com", eventId },
      stubVercel(),
    );
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.error).toBe("host_taken");

    const bad = await addCustomDomain(adminId, { host: "nope", eventId }, stubVercel());
    if (!bad.ok) expect(bad.error).toBe("bad_host");

    const both = await addCustomDomain(
      adminId,
      { host: "both.example.com", eventId, clientId: ownerId },
      stubVercel(),
    );
    if (!both.ok) expect(both.error).toBe("bad_target");

    const neither = await addCustomDomain(
      adminId,
      { host: "neither.example.com" },
      stubVercel(),
    );
    if (!neither.ok) expect(neither.error).toBe("bad_target");
  });

  it("does not resolve before verification, resolves to the right event after", async () => {
    const vercel = stubVercel();
    const added = await addCustomDomain(
      adminId,
      { host: "party.example.com", eventId },
      vercel,
    );
    if (!added.ok) throw new Error("setup failed");

    expect(await resolveHost("party.example.com")).toBeNull();

    const verified = await verifyCustomDomain(adminId, added.domain!.id, vercel);
    expect(verified.ok).toBe(true);
    expect(vercel.calls).toContain("verify:party.example.com");

    const target = await resolveHost("PARTY.example.com");
    expect(target).toEqual({ kind: "event", eventId });

    // The resolved event is the published invitation.
    const invitation = await getPublishedById(eventId);
    expect(invitation?.event.id).toBe(eventId);
  });

  it("a client domain resolves to the client's latest published event", async () => {
    const vercel = stubVercel();
    const added = await addCustomDomain(
      adminId,
      { host: "client.example.com", clientId: ownerId },
      vercel,
    );
    if (!added.ok) throw new Error("setup failed");
    await verifyCustomDomain(adminId, added.domain!.id, vercel);

    const target = await resolveHost("client.example.com");
    expect(target).toEqual({ kind: "client", clientId: ownerId });

    const invitation = await getLatestPublishedForClient(ownerId);
    expect(invitation?.event.id).toBe(eventId);
  });

  it("fails verification when the provider says unverified", async () => {
    const vercel = stubVercel(false);
    const added = await addCustomDomain(
      adminId,
      { host: "unverified.example.com", eventId },
      vercel,
    );
    if (!added.ok) throw new Error("setup failed");
    const result = await verifyCustomDomain(adminId, added.domain!.id, vercel);
    expect(result.ok).toBe(false);
    const rows = await listCustomDomains();
    const row = rows.find((r) => r.host === "unverified.example.com");
    expect(row?.verifiedAt).toBeNull();
  });

  it("removes a domain and calls the provider", async () => {
    const vercel = stubVercel();
    const added = await addCustomDomain(
      adminId,
      { host: "gone.example.com", eventId },
      vercel,
    );
    if (!added.ok) throw new Error("setup failed");
    const removed = await removeCustomDomain(adminId, added.domain!.id, vercel);
    expect(removed.ok).toBe(true);
    expect(vercel.calls).toContain("remove:gone.example.com");
    expect(await resolveHost("gone.example.com")).toBeNull();
    const rows = await listCustomDomains();
    expect(rows.find((r) => r.host === "gone.example.com")).toBeUndefined();
  });

  it("writes audit rows", async () => {
    const { eq } = await import("drizzle-orm");
    const rows = await getDb()
      .select()
      .from(schema.auditLog)
      .where(eq(schema.auditLog.adminId, adminId));
    const actions = rows.map((r) => r.action);
    expect(actions).toContain("domain.add");
    expect(actions).toContain("domain.verify");
    expect(actions).toContain("domain.remove");
  });
});
