import { randomUUID } from "node:crypto";

import { asc, eq } from "drizzle-orm";

import { getDb, schema } from "../db";
import { getVercelClient, type VercelClient } from "../vercel";
import { logAudit } from "./admin";

export type CustomDomain = typeof schema.customDomain.$inferSelect;

export type DomainResult =
  | { ok: true; domain?: CustomDomain }
  | { ok: false; error: "bad_host" | "bad_target" | "host_taken" | "not_found" | "provider" };

const HOST_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function normalizeHost(raw: string): string | null {
  const host = raw.trim().toLowerCase().replace(/\.$/, "").split(":")[0];
  return HOST_RE.test(host) ? host : null;
}

/**
 * Register a custom domain for an event or a client. Registers the host
 * with the provider when configured (plan v0.3.0: Vercel integration is
 * behind config and off by default); the row is stored either way so the
 * operator can verify later.
 */
export async function addCustomDomain(
  adminId: string,
  input: { host: string; eventId?: string | null; clientId?: string | null },
  vercel: VercelClient = getVercelClient(),
): Promise<DomainResult> {
  const host = normalizeHost(input.host);
  if (!host) return { ok: false, error: "bad_host" };
  const eventId = input.eventId || null;
  const clientId = input.clientId || null;
  if ((eventId ? 1 : 0) + (clientId ? 1 : 0) !== 1) {
    return { ok: false, error: "bad_target" };
  }
  const db = getDb();
  const existing = await db
    .select({ id: schema.customDomain.id })
    .from(schema.customDomain)
    .where(eq(schema.customDomain.host, host))
    .limit(1);
  if (existing[0]) return { ok: false, error: "host_taken" };

  const provider = await vercel.addDomain(host);
  if (!provider.ok && provider.error === "api_error") {
    return { ok: false, error: "provider" };
  }
  // not_configured is fine: the feature is off by default and the row is
  // kept for when the operator turns it on.
  const rows = await db
    .insert(schema.customDomain)
    .values({ id: randomUUID(), host, eventId, clientId })
    .returning();
  await logAudit(adminId, "domain.add", rows[0].id, host);
  return { ok: true, domain: rows[0] };
}

/** Ask the provider to verify; sets verified_at on success. */
export async function verifyCustomDomain(
  adminId: string,
  id: string,
  vercel: VercelClient = getVercelClient(),
): Promise<DomainResult> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.customDomain)
    .where(eq(schema.customDomain.id, id))
    .limit(1);
  const domain = rows[0];
  if (!domain) return { ok: false, error: "not_found" };
  const result = await vercel.verifyDomain(domain.host);
  if (!result.ok || result.verified === false) {
    return { ok: false, error: "provider" };
  }
  const updated = await db
    .update(schema.customDomain)
    .set({ verifiedAt: new Date() })
    .where(eq(schema.customDomain.id, id))
    .returning();
  await logAudit(adminId, "domain.verify", id, domain.host);
  return { ok: true, domain: updated[0] };
}

export async function removeCustomDomain(
  adminId: string,
  id: string,
  vercel: VercelClient = getVercelClient(),
): Promise<DomainResult> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.customDomain)
    .where(eq(schema.customDomain.id, id))
    .limit(1);
  const domain = rows[0];
  if (!domain) return { ok: false, error: "not_found" };
  await vercel.removeDomain(domain.host); // best effort; provider may be off
  await db.delete(schema.customDomain).where(eq(schema.customDomain.id, id));
  await logAudit(adminId, "domain.remove", id, domain.host);
  return { ok: true, domain };
}

export async function listCustomDomains(): Promise<CustomDomain[]> {
  return getDb()
    .select()
    .from(schema.customDomain)
    .orderBy(asc(schema.customDomain.host));
}

export type HostTarget =
  | { kind: "event"; eventId: string }
  | { kind: "client"; clientId: string };

/**
 * Resolve a request host to its target. Only verified domains resolve;
 * unverified hosts return null (plan v0.3.0 acceptance: a custom domain
 * resolves to the right event).
 */
export async function resolveHost(rawHost: string): Promise<HostTarget | null> {
  const host = normalizeHost(rawHost);
  if (!host) return null;
  const rows = await getDb()
    .select()
    .from(schema.customDomain)
    .where(eq(schema.customDomain.host, host))
    .limit(1);
  const domain = rows[0];
  if (!domain || !domain.verifiedAt) return null;
  if (domain.eventId) return { kind: "event", eventId: domain.eventId };
  if (domain.clientId) return { kind: "client", clientId: domain.clientId };
  return null;
}

export type EventTarget = { id: string; title: string; clientName: string };

/** Published-capable events for the admin domain form. */
export async function listEventTargets(): Promise<EventTarget[]> {
  const rows = await getDb()
    .select({
      id: schema.event.id,
      title: schema.event.title,
      clientName: schema.user.name,
    })
    .from(schema.event)
    .innerJoin(schema.user, eq(schema.event.ownerId, schema.user.id))
    .orderBy(asc(schema.event.title));
  return rows;
}
