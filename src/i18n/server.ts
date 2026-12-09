import { cookies } from "next/headers";

import { defaultLocale, getMessages, isLocale, type Locale } from ".";
import { getSessionUser } from "@/server/guards";

export const LOCALE_COOKIE = "bw_locale";

/**
 * Locale for app screens (auth, client area, admin): the language the user
 * picked (cookie), else their saved language, else English.
 */
export async function getAppLocale(): Promise<Locale> {
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (fromCookie && isLocale(fromCookie)) return fromCookie;
  const user = await getSessionUser().catch(() => null);
  if (user && isLocale(user.locale)) return user.locale;
  return defaultLocale;
}

export async function getT() {
  const locale = await getAppLocale();
  return { locale, t: getMessages(locale) };
}
