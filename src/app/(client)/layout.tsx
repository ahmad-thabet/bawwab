import type { ReactNode } from "react";

import { AppHeader } from "@/components/app-header";
import { LocaleScope } from "@/components/locale-scope";
import { ThemeScope } from "@/components/theme-scope";
import { ThemeToggle } from "@/components/theme-toggle";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { cookies } from "next/headers";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { getT } from "@/i18n/server";
import { requireUser } from "@/server/guards";

import { SignOutButton } from "./dashboard/sign-out-button";

export default async function ClientLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const { t } = await getT();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <LocaleScope>
    <ThemeScope className="flex flex-1 flex-col">
    <div className={user.role === "admin" ? "flex-1 pb-16 md:pb-0" : "flex-1"}>
      <AppHeader
        home="/dashboard"
        nav={
          user.role === "admin"
            ? [
                { href: "/dashboard", label: t.app.nav.myEvents },
                { href: "/admin", label: t.app.nav.admin },
              ]
            : [
                { href: "/dashboard", label: t.app.nav.dashboard },
                { href: "/billing", label: t.app.nav.billing },
              ]
        }
        right={
          <>
            <span className="hidden max-w-40 truncate text-sm text-stone-500 sm:inline">
              {user.name}
            </span>
            <ThemeToggle theme={theme} />
            <LocaleSwitcher />
            <SignOutButton />
          </>
        }
      />
      {children}
    </div>
    </ThemeScope>
    </LocaleScope>
  );
}
