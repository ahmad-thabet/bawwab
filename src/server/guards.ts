import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "./auth";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "client";
  locale: string;
  disabled: boolean;
  mustChangePassword: boolean;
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
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // A password chosen by an admin must be replaced before anything else.
  if (user.mustChangePassword) redirect("/change-password");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = requireUser();
  return (await user).role === "admin" ? user : redirect("/dashboard");
}
