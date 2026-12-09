import type { ReactNode } from "react";

import { isRtl } from "@/i18n";
import { I18nProvider } from "@/i18n/provider";
import { getAppLocale } from "@/i18n/server";

/** Sets language, direction and the client i18n context for an app area. */
export async function LocaleScope({ children }: { children: ReactNode }) {
  const locale = await getAppLocale();
  return (
    <div lang={locale} dir={isRtl(locale) ? "rtl" : "ltr"} className="flex flex-1 flex-col">
      <I18nProvider locale={locale}>{children}</I18nProvider>
    </div>
  );
}
