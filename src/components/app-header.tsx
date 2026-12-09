import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLockup } from "./ui";

export type NavItem = { href: string; label: string };

/**
 * Branded top navigation for the signed-in areas (v0.4.0 design system).
 * `right` receives server or client components (user name, sign-out).
 */
export function AppHeader({
  home,
  nav,
  right,
}: {
  home: string;
  nav: NavItem[];
  right?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-sand-50/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-6">
          <Link href={home} aria-label="Bawwab home">
            <BrandLockup name="Bawwab" />
          </Link>
          {nav.length > 0 && (
            <nav className="hidden items-center gap-1 md:flex">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-full px-3 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
        {right && <div className="flex shrink-0 items-center gap-3">{right}</div>}
      </div>
      {nav.length > 0 && (
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-stone-200/60 px-4 py-2 md:hidden">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
