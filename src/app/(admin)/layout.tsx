import type { ReactNode } from "react";

import { AppHeader } from "@/components/app-header";
import { LocaleScope } from "@/components/locale-scope";
import { ThemeScope } from "@/components/theme-scope";
import { ThemeToggle } from "@/components/theme-toggle";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { cookies } from "next/headers";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { getT } from "@/i18n/server";
import { requireAdmin } from "@/server/guards";

import { SignOutButton } from "../(client)/dashboard/sign-out-button";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const { t } = await getT();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const n = t.app.nav;
  const adminNav = [
    { href: "/dashboard", label: n.myEvents },
    { href: "/admin", label: n.overview },
    { href: "/admin/clients", label: n.clients },
    { href: "/admin/invoices", label: n.invoices },
    { href: "/admin/payments", label: n.payments },
    { href: "/admin/domains", label: n.domains },
    { href: "/admin/packages", label: n.packages },
    { href: "/admin/templates", label: n.templates },
    { href: "/admin/settings", label: n.settings },
    { href: "/admin/security", label: n.security },
  ];
  return (
    <LocaleScope>
    <ThemeScope className="flex flex-1 flex-col">
    <div className="flex-1">
      <AppHeader
        home="/admin"
        nav={adminNav}
        right={
          <>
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
