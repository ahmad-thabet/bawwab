import { randomUUID } from "node:crypto";

import { and, count, desc, eq } from "drizzle-orm";

import { getDb, schema } from "../db";

export type Package = typeof schema.pkg.$inferSelect;
export type Subscription = typeof schema.subscription.$inferSelect;

export type PackageInput = {
  name: string;
  maxEvents: number;
  maxGuestsPerEvent: number;
  allowedTemplates: string[];
  personalLinks: boolean;
  csvImport: boolean;
};

// --- Package CRUD (operator side) ---

export async function createPackage(input: PackageInput): Promise<Package> {
  const rows = await getDb()
    .insert(schema.pkg)
    .values({
      id: randomUUID(),
      name: input.name,
      maxEvents: input.maxEvents,
      maxGuestsPerEvent: input.maxGuestsPerEvent,
      allowedTemplates: JSON.stringify(input.allowedTemplates),
      personalLinks: input.personalLinks,
      csvImport: input.csvImport,
    })
    .returning();
  return rows[0];
}

export async function updatePackage(
  id: string,
  input: PackageInput,
): Promise<Package | null> {
  const rows = await getDb()
    .update(schema.pkg)
    .set({
      name: input.name,
      maxEvents: input.maxEvents,
      maxGuestsPerEvent: input.maxGuestsPerEvent,
      allowedTemplates: JSON.stringify(input.allowedTemplates),
      personalLinks: input.personalLinks,
      csvImport: input.csvImport,
    })
    .where(eq(schema.pkg.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function deletePackage(id: string): Promise<boolean> {
  const rows = await getDb()
    .delete(schema.pkg)
    .where(eq(schema.pkg.id, id))
    .returning({ id: schema.pkg.id });
  return rows.length > 0;
}

export async function listPackages(): Promise<Package[]> {
  return getDb().select().from(schema.pkg);
}

export async function assignPackage(
  userId: string,
  packageId: string,
  endsAt?: Date,
): Promise<Subscription> {
  // One current subscription per user: mark earlier ones expired.
  await getDb()
    .update(schema.subscription)
    .set({ status: "expired" })
    .where(
      and(
        eq(schema.subscription.userId, userId),
        eq(schema.subscription.status, "active"),
      ),
    );
  const rows = await getDb()
    .insert(schema.subscription)
    .values({ id: randomUUID(), userId, packageId, endsAt })
    .returning();
  return rows[0];
}

/**
 * The user's effective package: their active, unexpired subscription's
 * package, or null (no subscription / expired = grace: links keep
 * working, new content blocked).
 */
export async function getEffectivePackage(
  userId: string,
): Promise<{ pkg: Package; subscription: Subscription } | null> {
  const rows = await getDb()
    .select({ pkg: schema.pkg, subscription: schema.subscription })
    .from(schema.subscription)
    .innerJoin(schema.pkg, eq(schema.subscription.packageId, schema.pkg.id))
    .where(
      and(
        eq(schema.subscription.userId, userId),
        eq(schema.subscription.status, "active"),
      ),
    )
    .orderBy(desc(schema.subscription.createdAt))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (row.subscription.endsAt && row.subscription.endsAt < new Date()) {
    return null;
  }
  return row;
}

export type LimitAction = "create_event" | "add_guests" | "publish";

export type LimitResult =
  | { ok: true }
  | { ok: false; error: "no_subscription" | "limit_exceeded"; message: string };

/**
 * Server-side limit check (plan M8): called by every create/import in
 * the service layer. delta is how many of the resource this action adds.
 * Users with no effective package (expired subscription = grace) may not
 * create new content.
 */
export async function assertWithinLimit(
  userId: string,
  action: LimitAction,
  delta: number,
  eventId?: string,
): Promise<LimitResult> {
  const effective = await getEffectivePackage(userId);
  if (!effective) {
    return {
      ok: false,
      error: "no_subscription",
      message: "Your package has expired. Existing links keep working.",
    };
  }
  const { pkg } = effective;
  const db = getDb();

  if (action === "create_event" || action === "publish") {
    const rows = await db
      .select({ n: count() })
      .from(schema.event)
      .where(eq(schema.event.ownerId, userId));
    if (rows[0].n + delta > pkg.maxEvents) {
      return {
        ok: false,
        error: "limit_exceeded",
        message: `Your package allows ${pkg.maxEvents} events.`,
      };
    }
  }

  if (action === "add_guests") {
    if (!eventId) throw new Error("add_guests requires eventId");
    const rows = await db
      .select({ n: count() })
      .from(schema.guest)
      .where(eq(schema.guest.eventId, eventId));
    if (rows[0].n + delta > pkg.maxGuestsPerEvent) {
      return {
        ok: false,
        error: "limit_exceeded",
        message: `Your package allows ${pkg.maxGuestsPerEvent} guests per event.`,
      };
    }
  }

  return { ok: true };
}

export type FeatureFlag = "personal_links" | "csv_import";

/** Server-side feature-flag check (plan M8). */
export async function hasFeature(
  userId: string,
  flag: FeatureFlag,
): Promise<boolean> {
  const effective = await getEffectivePackage(userId);
  if (!effective) return false;
  return flag === "personal_links"
    ? effective.pkg.personalLinks
    : effective.pkg.csvImport;
}

/** True when the template key is in the user's package allow-list. */
export async function templateAllowed(
  userId: string,
  templateKey: string,
): Promise<boolean> {
  const effective = await getEffectivePackage(userId);
  if (!effective) return false;
  const allowed = JSON.parse(effective.pkg.allowedTemplates) as string[];
  return allowed.includes(templateKey);
}
