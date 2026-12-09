import type { ReactNode } from "react";

import { AppHeader } from "@/components/app-header";
import { requireUser } from "@/server/guards";

import { SignOutButton } from "./dashboard/sign-out-button";

export default async function ClientLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen">
      <AppHeader
        home="/dashboard"
        nav={[{ href: "/dashboard", label: "Dashboard" }]}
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
