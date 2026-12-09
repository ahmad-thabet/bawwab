"use server";

import { cookies } from "next/headers";
import { eq } from "drizzle-orm";

import { isLocale } from ".";
import { LOCALE_COOKIE } from "./server";
import { getSessionUser } from "@/server/guards";
import { getDb, schema } from "@/server/db";

/** Saves the language: a cookie for everyone, and the user's own setting when signed in. */
export async function setLocaleAction(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  const user = await getSessionUser().catch(() => null);
  if (user) {
    await getDb()
      .update(schema.user)
      .set({ locale, updatedAt: new Date() })
      .where(eq(schema.user.id, user.id));
  }
}
