import Link from "next/link";
import type { ReactNode } from "react";

import { AdminNav } from "@/components/admin-nav";
import { BrandLockup } from "@/components/ui";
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
  const controls = (
    <>
      <ThemeToggle theme={theme} />
      <LocaleSwitcher />
      <SignOutButton />
    </>
  );
  return (
    <LocaleScope>
      <ThemeScope className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-sand-50 print:hidden">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
            <Link href="/admin" aria-label="Bawwab home" className="inline-flex min-h-11 items-center">
              <BrandLockup name="Bawwab" />
            </Link>
            <div className="hidden items-center gap-2 lg:flex [&_button]:min-h-11">
              {controls}
            </div>
            <AdminNav items={adminNav} controls={controls} />
          </div>
        </header>
        <div className="admin-content flex-1 [overflow-wrap:anywhere]">{children}</div>
      </ThemeScope>
    </LocaleScope>
  );
}
