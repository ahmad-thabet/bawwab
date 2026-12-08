import { randomUUID } from "node:crypto";

import { and, count, eq, gte } from "drizzle-orm";

import { getDb, schema } from "../db";
import { hashPassword } from "../password";
import { getSetting } from "./admin";

/**
 * Self-signup with trials (plan v0.3.0). OFF by default: the operator
 * flips the `signup_enabled` site setting and picks a trial package.
 * New signups get a subscription with source "trial" and trial_ends_at;
 * when the trial ends the usual grace rules apply (links keep working,
 * new content blocked).
 */

export const SIGNUP_ENABLED_KEY = "signup_enabled";
export const TRIAL_PACKAGE_KEY = "trial_package_id";
export const SIGNUP_DAILY_CAP_KEY = "signup_daily_cap";

export const DEFAULT_SIGNUP_DAILY_CAP = 20;
/** Trial length when the chosen package has no duration. */
export const DEFAULT_TRIAL_DAYS = 14;

export async function isSignupEnabled(): Promise<boolean> {
  return (await getSetting(SIGNUP_ENABLED_KEY)) === "true";
}

export async function signupDailyCap(): Promise<number> {
  const raw = await getSetting(SIGNUP_DAILY_CAP_KEY);
  const parsed = raw ? Number(raw) : NaN;
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_SIGNUP_DAILY_CAP;
}

export async function trialPackageId(): Promise<string | null> {
  return getSetting(TRIAL_PACKAGE_KEY);
}

export type SignupResult =
  | { ok: true; userId: string; trialEndsAt: Date | null }
  | {
      ok: false;
      error: "disabled" | "no_trial_package" | "cap_reached" | "email_taken" | "invalid_input";
      message: string;
    };

export async function signUpClient(input: {
  name: string;
  email: string;
  password: string;
  locale?: string;
}): Promise<SignupResult> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name || !email.includes("@") || input.password.length < 8) {
    return { ok: false, error: "invalid_input", message: "Check your details and try again." };
  }
  if (!(await isSignupEnabled())) {
    return { ok: false, error: "disabled", message: "Sign up is not open right now." };
  }
  const db = getDb();
  const packageId = await trialPackageId();
  const pkgs = packageId
    ? await db.select().from(schema.pkg).where(eq(schema.pkg.id, packageId)).limit(1)
    : [];
  if (pkgs.length === 0) {
    return { ok: false, error: "no_trial_package", message: "Sign up is not open right now." };
  }
  const trialPkg = pkgs[0];

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todays = await db
    .select({ n: count() })
    .from(schema.subscription)
    .where(
      and(
        eq(schema.subscription.source, "trial"),
        gte(schema.subscription.createdAt, todayStart),
      ),
    );
  if (todays[0].n >= (await signupDailyCap())) {
    return { ok: false, error: "cap_reached", message: "Sign up is full for today. Try again tomorrow." };
  }

  const existing = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, email))
    .limit(1);
  if (existing.length > 0) {
    return { ok: false, error: "email_taken", message: "That email already has an account." };
  }

  const userId = randomUUID();
  const passwordHash = await hashPassword(input.password);
  const trialEndsAt = new Date(
    Date.now() + (trialPkg.durationDays ?? DEFAULT_TRIAL_DAYS) * 24 * 60 * 60 * 1000,
  );
  await db.transaction(async (tx) => {
    await tx.insert(schema.user).values({
      id: userId,
      name,
      email,
      role: "client",
      locale: input.locale ?? "en",
    });
    await tx.insert(schema.account).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
    });
    await tx.insert(schema.subscription).values({
      id: randomUUID(),
      userId,
      packageId: trialPkg.id,
      source: "trial",
      trialEndsAt,
      endsAt: trialEndsAt,
    });
  });
  return { ok: true, userId, trialEndsAt };
}
