import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLockup, cardClass } from "./ui";

/** Centered, branded shell for the auth pages (v0.4.0 design system). */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link href="/" aria-label="Back to the landing page">
        <BrandLockup name="Bawwab" />
      </Link>
      <div className={`${cardClass} mt-8 w-full max-w-sm p-6`}>
        <h1 className="font-display text-xl font-bold tracking-tight">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-stone-500">{subtitle}</div>}
        {children}
      </div>
      {footer && (
        <div className="mt-4 text-center text-sm text-stone-500">{footer}</div>
      )}
    </main>
  );
}
