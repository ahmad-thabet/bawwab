import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { eq } from "drizzle-orm";

import { getAuth } from "./auth";
import { getDb, schema } from "./db";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "client";
  locale: string;
  disabled: boolean;
  mustChangePassword: boolean;
  twoFactorEnabled: boolean;
};

/** Returns the signed-in, non-disabled user, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getAuth().api.getSession({
    headers: await headers(),
  });
  const user = session?.user;
  if (!user || user.disabled) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as SessionUser["role"],
    locale: user.locale,
    disabled: user.disabled,
    mustChangePassword: Boolean(user.mustChangePassword),
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // A password chosen by an admin must be replaced before anything else.
  if (user.mustChangePassword) redirect("/change-password");
  return user;
}

/** An admin session without the two-factor gate; only the security page itself uses this. */
export async function requireAdminAllow2faSetup(): Promise<SessionUser> {
  const user = await requireUser();
  return user.role === "admin" ? user : redirect("/dashboard");
}

/** True when the operator asked for two-factor on every admin account. */
export async function adminTwoFactorRequired(): Promise<boolean> {
  const rows = await getDb()
    .select({ value: schema.siteSetting.value })
    .from(schema.siteSetting)
    .where(eq(schema.siteSetting.key, "require_admin_2fa"))
    .limit(1);
  return rows[0]?.value === "true";
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireAdminAllow2faSetup();
  // When required, an admin without two-factor can only reach the security page.
  if (!user.twoFactorEnabled && (await adminTwoFactorRequired())) redirect("/admin/security");
  return user;
}
