import { randomUUID } from "node:crypto";

import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";

import { usageLevel, worstLevel } from "@/lib/usage";

import { getDb, schema } from "../db";
import { logAudit } from "./admin";
import { getUsage } from "./packages";

/** A client asks for an upgrade. One open request per client at a time. */
export async function requestUpgrade(userId: string): Promise<{ ok: true; created: boolean }> {
  const db = getDb();
  const open = await db
    .select({ id: schema.upgradeRequest.id })
    .from(schema.upgradeRequest)
    .where(and(eq(schema.upgradeRequest.userId, userId), eq(schema.upgradeRequest.status, "open")))
    .limit(1);
  if (open.length > 0) return { ok: true, created: false };
  await db.insert(schema.upgradeRequest).values({ id: randomUUID(), userId });
  return { ok: true, created: true };
}

export async function hasOpenUpgradeRequest(userId: string): Promise<boolean> {
  const rows = await getDb()
    .select({ id: schema.upgradeRequest.id })
    .from(schema.upgradeRequest)
    .where(and(eq(schema.upgradeRequest.userId, userId), eq(schema.upgradeRequest.status, "open")))
    .limit(1);
  return rows.length > 0;
}

/** Admin only (callers use requireAdmin). */
export async function listOpenUpgradeRequests() {
  return getDb()
    .select({
      id: schema.upgradeRequest.id,
      createdAt: schema.upgradeRequest.createdAt,
      userId: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
    })
    .from(schema.upgradeRequest)
    .innerJoin(schema.user, eq(schema.upgradeRequest.userId, schema.user.id))
    .where(eq(schema.upgradeRequest.status, "open"))
    .orderBy(asc(schema.upgradeRequest.createdAt));
}

export async function handleUpgradeRequest(adminId: string, id: string): Promise<boolean> {
  const rows = await getDb()
    .update(schema.upgradeRequest)
    .set({ status: "handled", handledAt: new Date() })
    .where(and(eq(schema.upgradeRequest.id, id), eq(schema.upgradeRequest.status, "open")))
    .returning({ userId: schema.upgradeRequest.userId });
  if (rows.length === 0) return false;
  await logAudit(adminId, "upgrade.handled", rows[0].userId);
  return true;
}

/** Operator dashboard v1 (plan v0.9.0 item 6). Admin only: callers use requireAdmin. */
export async function operatorOverview(now = new Date()) {
  const db = getDb();
  // Paid invoices per month, last 6 months, per currency.
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const month = sql<string>`to_char(${schema.invoice.paidAt} at time zone 'UTC', 'YYYY-MM')`;
  const paid = await db
    .select({
      month,
      currency: schema.invoice.currency,
      count: sql<number>`count(*)::int`,
      total: sql<number>`coalesce(sum(${schema.invoice.amount}), 0)::int`,
    })
    .from(schema.invoice)
    .where(and(eq(schema.invoice.status, "paid"), gte(schema.invoice.paidAt, since)))
    .groupBy(month, schema.invoice.currency)
    .orderBy(desc(month));

  // Active subscriptions ending within 30 days.
  const horizon = new Date(now.getTime() + 30 * 86_400_000);
  const endsAt = sql<Date>`coalesce(${schema.subscription.endsAt}, ${schema.subscription.trialEndsAt})`;
  const expiring = await db
    .select({
      userId: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      endsAt,
    })
    .from(schema.subscription)
    .innerJoin(schema.user, eq(schema.subscription.userId, schema.user.id))
    .where(
      and(
        eq(schema.subscription.status, "active"),
        gte(endsAt, now),
        lte(endsAt, horizon),
      ),
    )
    .orderBy(asc(endsAt));

  // Clients at 80% or more of the event or guest limit.
  const clients = await db
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email })
    .from(schema.user)
    .where(eq(schema.user.role, "client"))
    .limit(500);
  const nearLimit: { id: string; name: string; email: string; level: "warn" | "full" }[] = [];
  for (const c of clients) {
    const u = await getUsage(c.id);
    if (!u) continue;
    const level = worstLevel([
      usageLevel(u.eventsUsed, u.maxEvents),
      usageLevel(u.guestsUsed, u.maxTotalGuests),
    ]);
    if (level !== "ok") nearLimit.push({ ...c, level });
  }
  return { paid, expiring, nearLimit };
}
