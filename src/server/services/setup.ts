import { timingSafeEqual } from "node:crypto";

import { eq } from "drizzle-orm";

import { getAuth } from "../auth";
import { getDb, schema } from "../db";

export type SetupResult =
  | { ok: true }
  | { ok: false; error: "setup_locked" | "invalid_token" | "signup_failed" };

function tokenMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function adminExists(): Promise<boolean> {
  const rows = await getDb()
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.role, "admin"))
    .limit(1);
  return rows.length > 0;
}

/** Creates an admin user with a verified credential account. */
export async function createAdminUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<void> {
  const result = await getAuth().api.signUpEmail({
    body: { name: input.name, email: input.email, password: input.password },
  });
  if (!result.user?.id) throw new Error("signup failed");
  await getDb()
    .update(schema.user)
    .set({ role: "admin" })
    .where(eq(schema.user.id, result.user.id));
}

/** First-admin setup flow behind the one-time SETUP_TOKEN (plan section 10). */
export async function createFirstAdmin(input: {
  token: string;
  name: string;
  email: string;
  password: string;
}): Promise<SetupResult> {
  if (await adminExists()) return { ok: false, error: "setup_locked" };
  const expected = process.env.SETUP_TOKEN;
  if (!expected || !tokenMatches(input.token, expected)) {
    return { ok: false, error: "invalid_token" };
  }
  try {
    await createAdminUser(input);
    return { ok: true };
  } catch {
    return { ok: false, error: "signup_failed" };
  }
}
