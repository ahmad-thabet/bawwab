import type { ReactNode } from "react";

import { AppHeader } from "@/components/app-header";
import { requireAdmin } from "@/server/guards";

import { SignOutButton } from "../(client)/dashboard/sign-out-button";

const adminNav = [
  { href: "/dashboard", label: "My events" },
  { href: "/admin", label: "Overview" },
  { href: "/admin/clients", label: "Clients" },
  { href: "/admin/invoices", label: "Invoices" },
  { href: "/admin/domains", label: "Domains" },
  { href: "/admin/packages", label: "Packages" },
  { href: "/admin/templates", label: "Templates" },
  { href: "/admin/settings", label: "Settings" },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <div className="flex-1">
      <AppHeader
        home="/admin"
        nav={adminNav}
        right={
          <>
            <SignOutButton />
          </>
        }
      />
      {children}
    </div>
  );
}
