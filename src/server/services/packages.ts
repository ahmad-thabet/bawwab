import { randomUUID } from "node:crypto";

import { and, count, desc, eq } from "drizzle-orm";

import { getDb, schema, type Db } from "../db";

type PackageReader = Pick<Db, "select">;
type PackageWriter = Pick<Db, "select" | "insert">;

/** One account-wide lock covers per-event and total package counters. */
export async function withPackageWrite<T>(userId: string, write: (db: PackageWriter) => Promise<T>): Promise<T> {
  return getDb().transaction(async (tx) => {
    await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, userId)).for("update");
    return write(tx);
  });
}

export type Package = typeof schema.pkg.$inferSelect;
export type Subscription = typeof schema.subscription.$inferSelect;

export type PackageInput = {
  name: string;
  description?: string;
  priceNote?: string;
  durationDays?: number;
  maxEvents: number;
  maxGuestsPerEvent: number;
  maxTotalGuests?: number;
  allowedTemplates: string[];
  personalLinks: boolean;
  csvImport: boolean;
  rsvp?: boolean;
  uploads?: boolean;
  maxUploadBytes?: number | null;
};

// --- Package CRUD (operator side) ---

export async function createPackage(input: PackageInput): Promise<Package> {
  const rows = await getDb()
    .insert(schema.pkg)
    .values({
      id: randomUUID(),
      name: input.name,
      description: input.description ?? "",
      priceNote: input.priceNote,
      durationDays: input.durationDays,
      maxEvents: input.maxEvents,
      maxGuestsPerEvent: input.maxGuestsPerEvent,
      maxTotalGuests: input.maxTotalGuests,
      allowedTemplates: JSON.stringify(input.allowedTemplates),
      personalLinks: input.personalLinks,
      csvImport: input.csvImport,
      rsvp: input.rsvp ?? true,
      uploads: input.uploads ?? false,
      maxUploadBytes: input.maxUploadBytes ?? null,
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
      description: input.description ?? "",
      priceNote: input.priceNote,
      durationDays: input.durationDays,
      maxEvents: input.maxEvents,
      maxGuestsPerEvent: input.maxGuestsPerEvent,
      maxTotalGuests: input.maxTotalGuests,
      allowedTemplates: JSON.stringify(input.allowedTemplates),
      personalLinks: input.personalLinks,
      csvImport: input.csvImport,
      rsvp: input.rsvp ?? true,
      uploads: input.uploads ?? false,
      maxUploadBytes: input.maxUploadBytes ?? null,
    })
    .where(eq(schema.pkg.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function deletePackage(id: string): Promise<boolean> {
  // Refuse to delete a package that still has subscriptions
  // (subscription.package_id is ON DELETE RESTRICT).
  const subs = await getDb()
    .select({ id: schema.subscription.id })
    .from(schema.subscription)
    .where(eq(schema.subscription.packageId, id))
    .limit(1);
  if (subs.length > 0) return false;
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

async function getDefaultPackage(db: PackageReader): Promise<Package | null> {
  const setting = await db
    .select()
    .from(schema.siteSetting)
    .where(eq(schema.siteSetting.key, "default_package_id"))
    .limit(1);
  if (!setting[0]) return null;
  const rows = await db
    .select()
    .from(schema.pkg)
    .where(eq(schema.pkg.id, setting[0].value))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * The user's effective package (plan M8):
 * - an active, unexpired subscription wins;
 * - an expired subscription means grace: null (links keep working, new
 *   content blocked);
 * - a user who never had a subscription falls back to the operator's
 *   default package.
 */
export async function getEffectivePackage(
  userId: string,
  db: PackageReader = getDb(),
): Promise<{ pkg: Package; subscription: Subscription | null } | null> {
  const rows = await db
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
  if (row) {
    const now = new Date();
    if (row.subscription.endsAt && row.subscription.endsAt < now) {
      return null; // expired = grace
    }
    if (row.subscription.trialEndsAt && row.subscription.trialEndsAt < now) {
      return null; // trial over = grace
    }
    return row;
  }
  // Any expired subscription at all? Then the user is in grace, not on
  // the default package.
  const expired = await db
    .select({ id: schema.subscription.id })
    .from(schema.subscription)
    .where(eq(schema.subscription.userId, userId))
    .limit(1);
  if (expired.length > 0) return null;
  const pkg = await getDefaultPackage(db);
  return pkg ? { pkg, subscription: null } : null;
}

/**
 * Admins (the operator) are not sold packages: an admin with no
 * subscription of their own creates and manages events directly, with no
 * limits (v0.5.0). An admin who is explicitly assigned a package is
 * limited by it like any client.
 */
export async function isAdminUser(userId: string, db: PackageReader = getDb()): Promise<boolean> {
  const rows = await db
    .select({ role: schema.user.role })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);
  if (rows[0]?.role !== "admin") return false;
  const subs = await db
    .select({ id: schema.subscription.id })
    .from(schema.subscription)
    .where(eq(schema.subscription.userId, userId))
    .limit(1);
  return subs.length === 0;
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
  db: PackageReader = getDb(),
): Promise<LimitResult> {
  if (await isAdminUser(userId, db)) return { ok: true };
  const effective = await getEffectivePackage(userId, db);
  if (!effective) {
    return {
      ok: false,
      error: "no_subscription",
      message: "Your package has expired. Existing links keep working.",
    };
  }
  const { pkg } = effective;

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
    if (pkg.maxTotalGuests != null) {
      const totals = await db
        .select({ n: count() })
        .from(schema.guest)
        .innerJoin(schema.event, eq(schema.guest.eventId, schema.event.id))
        .where(eq(schema.event.ownerId, userId));
      if (totals[0].n + delta > pkg.maxTotalGuests) {
        return {
          ok: false,
          error: "limit_exceeded",
          message: `Your package allows ${pkg.maxTotalGuests} guests in total.`,
        };
      }
    }
  }

  return { ok: true };
}

/** Usage meter data for the client UI (plan M8; never the only check). */
export async function getUsage(userId: string): Promise<{
  packageName: string;
  eventsUsed: number;
  maxEvents: number;
  guestsUsed: number;
  maxTotalGuests: number | null;
} | null> {
  if (await isAdminUser(userId)) return null;
  const effective = await getEffectivePackage(userId);
  if (!effective) return null;
  const db = getDb();
  const eventsUsed = (
    await db
      .select({ n: count() })
      .from(schema.event)
      .where(eq(schema.event.ownerId, userId))
  )[0].n;
  const guestsUsed = (
    await db
      .select({ n: count() })
      .from(schema.guest)
      .innerJoin(schema.event, eq(schema.guest.eventId, schema.event.id))
      .where(eq(schema.event.ownerId, userId))
  )[0].n;
  return {
    packageName: effective.pkg.name,
    eventsUsed,
    maxEvents: effective.pkg.maxEvents,
    guestsUsed,
    maxTotalGuests: effective.pkg.maxTotalGuests,
  };
}

export type FeatureFlag = "personal_links" | "csv_import" | "rsvp" | "uploads";

/** Server-side feature-flag check (plan M8). */
export async function hasFeature(
  userId: string,
  flag: FeatureFlag,
  db: PackageReader = getDb(),
): Promise<boolean> {
  if (await isAdminUser(userId, db)) return true;
  const effective = await getEffectivePackage(userId, db);
  if (!effective) return false;
  if (flag === "personal_links") return effective.pkg.personalLinks;
  if (flag === "csv_import") return effective.pkg.csvImport;
  if (flag === "uploads") return effective.pkg.uploads;
  return effective.pkg.rsvp;
}

/** True when the template key is in the user's package allow-list. */
export async function templateAllowed(
  userId: string,
  templateKey: string,
  db: PackageReader = getDb(),
): Promise<boolean> {
  if (await isAdminUser(userId, db)) return true;
  const effective = await getEffectivePackage(userId, db);
  if (!effective) return false;
  const allowed = JSON.parse(effective.pkg.allowedTemplates) as string[];
  return allowed.includes(templateKey);
}
