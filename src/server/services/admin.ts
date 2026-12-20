import { randomUUID } from "node:crypto";

import { and, count, desc, eq, sql } from "drizzle-orm";

import { getDb, schema, type Db } from "../db";
import { hashPassword } from "../password";

export type ClientRow = typeof schema.user.$inferSelect;

export type AdminResult =
  | { ok: true; user?: ClientRow }
  | { ok: false; error: "not_found" | "email_taken" | "last_admin" };

/** Every admin action writes an audit row (plan section 4). */
export async function logAudit(
  adminId: string,
  action: string,
  target: string,
  detail?: string,
): Promise<void> {
  await getDb().insert(schema.auditLog).values({
    id: randomUUID(),
    adminId,
    action,
    target,
    detail,
  });
}

/** Signs a user out everywhere: deletes every session row. */
export async function revokeUserSessions(userId: string): Promise<void> {
  await getDb().delete(schema.session).where(eq(schema.session.userId, userId));
}

// --- Clients ---

/**
 * Admin-created clients only (plan section 2: no self-signup in MVP). With
 * no password the client has no credential yet: the caller issues an invite
 * link (plan v0.6.0). A password is the fallback for when invites cannot be
 * delivered.
 */
export async function createClient(
  adminId: string,
  input: { name: string; email: string; password?: string; locale?: string },
): Promise<AdminResult> {
  const db = getDb();
  const existing = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, input.email))
    .limit(1);
  if (existing.length > 0) return { ok: false, error: "email_taken" };
  const userId = randomUUID();
  const passwordHash = input.password ? await hashPassword(input.password) : null;
  await db.transaction(async (tx) => {
    await tx.insert(schema.user).values({
      id: userId,
      name: input.name,
      email: input.email,
      role: "client",
      locale: input.locale ?? "en",
      // An admin-chosen password is temporary: force a change at first login.
      mustChangePassword: Boolean(passwordHash),
    });
    if (passwordHash) {
      await tx.insert(schema.account).values({
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      });
    }
  });
  await logAudit(adminId, "client.create", userId, input.email);
  const rows = await db
    .select()
    .from(schema.user)
    .where(eq(schema.user.id, userId));
  return { ok: true, user: rows[0] };
}

export async function listClients(): Promise<ClientRow[]> {
  return getDb()
    .select()
    .from(schema.user)
    .orderBy(desc(schema.user.createdAt));
}

/** Manual password reset (plan section 2: email optional in MVP). */
export async function resetClientPassword(
  adminId: string,
  userId: string,
  newPassword: string,
): Promise<AdminResult> {
  const db = getDb();
  const rows = await db
    .update(schema.account)
    .set({ password: await hashPassword(newPassword) })
    .where(eq(schema.account.userId, userId))
    .returning({ id: schema.account.id });
  if (rows.length === 0) return { ok: false, error: "not_found" };
  await db
    .update(schema.user)
    .set({ mustChangePassword: true, updatedAt: new Date() })
    .where(eq(schema.user.id, userId));
  await revokeUserSessions(userId);
  await logAudit(adminId, "client.reset_password", userId);
  return { ok: true };
}

/** Clears the must-change flag after the user chose their own password. */
export async function clearMustChangePassword(userId: string): Promise<void> {
  await getDb()
    .update(schema.user)
    .set({ mustChangePassword: false, updatedAt: new Date() })
    .where(eq(schema.user.id, userId));
}

/** Returns a user's login email, or null when the user does not exist. */
export async function getUserEmail(userId: string): Promise<string | null> {
  const db = getDb();
  const rows = await db
    .select({ email: schema.user.email })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);
  return rows[0]?.email ?? null;
}

export async function setClientDisabled(
  adminId: string,
  userId: string,
  disabled: boolean,
): Promise<AdminResult> {
  const db = getDb();
  if (disabled) {
    // The last enabled admin can never be disabled (plan 2.4 item 5).
    const admins = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(and(eq(schema.user.role, "admin"), eq(schema.user.disabled, false)));
    if (admins.length === 1 && admins[0].id === userId) return { ok: false, error: "last_admin" };
  }
  const rows = await db
    .update(schema.user)
    .set({ disabled, updatedAt: new Date() })
    .where(eq(schema.user.id, userId))
    .returning({ id: schema.user.id });
  if (rows.length === 0) return { ok: false, error: "not_found" };
  if (disabled) await revokeUserSessions(userId);
  await logAudit(adminId, disabled ? "client.disable" : "client.enable", userId);
  return { ok: true };
}

// --- Site settings ---

export async function getSetting(key: string): Promise<string | null> {
  const rows = await getDb()
    .select()
    .from(schema.siteSetting)
    .where(eq(schema.siteSetting.key, key))
    .limit(1);
  return rows[0]?.value ?? null;
}

export async function setSetting(
  adminId: string,
  key: string,
  value: string,
): Promise<void> {
  await getDb()
    .insert(schema.siteSetting)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
  await logAudit(adminId, "setting.update", key);
}

// --- Template enable/disable ---

export async function isTemplateEnabled(key: string, db: Pick<Db, "select"> = getDb()): Promise<boolean> {
  const rows = await db
    .select()
    .from(schema.templateSetting)
    .where(eq(schema.templateSetting.key, key))
    .limit(1);
  return rows[0]?.enabled ?? true; // default: enabled
}

export async function setTemplateEnabled(
  adminId: string,
  key: string,
  enabled: boolean,
): Promise<void> {
  await getDb()
    .insert(schema.templateSetting)
    .values({ key, enabled })
    .onConflictDoUpdate({
      target: schema.templateSetting.key,
      set: { enabled },
    });
  await logAudit(adminId, enabled ? "template.enable" : "template.disable", key);
}

export async function listTemplateSettings(): Promise<
  Record<string, boolean>
> {
  const rows = await getDb().select().from(schema.templateSetting);
  return Object.fromEntries(rows.map((r) => [r.key, r.enabled]));
}

// --- Usage overview ---

export async function usageOverview(): Promise<{
  clients: number;
  events: number;
  guests: number;
  opens: number;
}> {
  const db = getDb();
  const clients = (
    await db
      .select({ n: count() })
      .from(schema.user)
      .where(eq(schema.user.role, "client"))
  )[0].n;
  const events = (await db.select({ n: count() }).from(schema.event))[0].n;
  const guests = (await db.select({ n: count() }).from(schema.guest))[0].n;
  const opens = (
    await db
      .select({ n: sql<number>`coalesce(sum(${schema.guest.openCount}), 0)` })
      .from(schema.guest)
  )[0].n;
  return { clients, events, guests, opens };
}

export async function listAuditLog(limit = 50) {
  return getDb()
    .select()
    .from(schema.auditLog)
    .orderBy(desc(schema.auditLog.createdAt))
    .limit(limit);
}
