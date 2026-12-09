import { createHash, randomBytes, randomUUID } from "node:crypto";

import { and, eq, gt, isNull } from "drizzle-orm";

import { getDb, schema } from "../db";
import { hashPassword } from "../password";
import { revokeUserSessions } from "./admin";

/** Invites last 7 days (plan v0.6.0). */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MIN_PASSWORD_LENGTH = 8;

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Issues a single-use invite and voids the user's older unused invites.
 * Returns the plaintext token, which is never stored.
 */
export async function issueInvite(
  userId: string,
  nowMs: number = Date.now(),
): Promise<{ token: string; expiresAt: Date }> {
  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(nowMs + INVITE_TTL_MS);
  await db.transaction(async (tx) => {
    await tx
      .delete(schema.inviteToken)
      .where(and(eq(schema.inviteToken.userId, userId), isNull(schema.inviteToken.usedAt)));
    await tx.insert(schema.inviteToken).values({
      id: randomUUID(),
      userId,
      tokenHash: hashInviteToken(token),
      expiresAt,
    });
  });
  return { token, expiresAt };
}

export type InviteInfo =
  | { status: "valid"; name: string; locale: string }
  | { status: "expired" | "used" | "invalid"; locale?: string };

/** Looks an invite up without using it. */
export async function getInvite(
  token: string,
  nowMs: number = Date.now(),
): Promise<InviteInfo> {
  const rows = await getDb()
    .select({
      usedAt: schema.inviteToken.usedAt,
      expiresAt: schema.inviteToken.expiresAt,
      name: schema.user.name,
      locale: schema.user.locale,
    })
    .from(schema.inviteToken)
    .innerJoin(schema.user, eq(schema.inviteToken.userId, schema.user.id))
    .where(eq(schema.inviteToken.tokenHash, hashInviteToken(token)))
    .limit(1);
  const row = rows[0];
  if (!row) return { status: "invalid" };
  if (row.usedAt) return { status: "used", locale: row.locale };
  if (row.expiresAt.getTime() <= nowMs) return { status: "expired", locale: row.locale };
  return { status: "valid", name: row.name, locale: row.locale };
}

export type AcceptInviteResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "expired" | "used" | "too_short" };

/**
 * Sets the client's password from a valid invite and marks the invite used.
 * The mark is one conditional UPDATE, so two parallel requests cannot both
 * succeed with the same token.
 */
export async function acceptInvite(
  token: string,
  password: string,
  nowMs: number = Date.now(),
): Promise<AcceptInviteResult> {
  if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, error: "too_short" };
  const info = await getInvite(token, nowMs);
  if (info.status !== "valid") return { ok: false, error: info.status };
  const db = getDb();
  const claimed = await db
    .update(schema.inviteToken)
    .set({ usedAt: new Date(nowMs) })
    .where(
      and(
        eq(schema.inviteToken.tokenHash, hashInviteToken(token)),
        isNull(schema.inviteToken.usedAt),
        gt(schema.inviteToken.expiresAt, new Date(nowMs)),
      ),
    )
    .returning({ userId: schema.inviteToken.userId });
  if (claimed.length === 0) return { ok: false, error: "used" };
  const userId = claimed[0].userId;
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(schema.account)
      .set({ password: passwordHash, updatedAt: new Date() })
      .where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, "credential")))
      .returning({ id: schema.account.id });
    if (updated.length === 0) {
      await tx.insert(schema.account).values({
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      });
    }
    // The invite reached this person, so the address is confirmed.
    await tx
      .update(schema.user)
      .set({ emailVerified: true, mustChangePassword: false, updatedAt: new Date() })
      .where(eq(schema.user.id, userId));
  });
  await revokeUserSessions(userId);
  return { ok: true };
}
