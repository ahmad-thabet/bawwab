import type { ReactNode } from "react";

import { AppHeader } from "@/components/app-header";
import { requireUser } from "@/server/guards";

import { SignOutButton } from "./dashboard/sign-out-button";

export default async function ClientLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex-1">
      <AppHeader
        home="/dashboard"
        nav={
          user.role === "admin"
            ? [
                { href: "/dashboard", label: "My events" },
                { href: "/admin", label: "Admin" },
              ]
            : [{ href: "/dashboard", label: "Dashboard" }]
        }
        right={
          <>
            <span className="hidden max-w-40 truncate text-sm text-stone-500 sm:inline">
              {user.name}
            </span>
            <SignOutButton />
          </>
        }
      />
      {children}
    </div>
  );
}
