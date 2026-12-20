import type { ReactNode } from "react";

/**
 * Shared UI primitives (v0.4.0 design system). Class strings are exported
 * so client components can use them too; everything is RTL-safe (logical
 * properties only, see docs/i18n.md).
 */

export const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-sand-50 disabled:cursor-not-allowed disabled:opacity-50";

export const buttonPrimary = `${buttonBase} bg-brand-700 text-white shadow-sm hover:bg-brand-800`;

export const buttonSecondary = `${buttonBase} border border-stone-300 bg-white text-stone-800 hover:border-brand-400 hover:text-brand-800`;

export const buttonDanger = `${buttonBase} border border-red-300 bg-white text-red-700 hover:bg-red-50`;

export const buttonSmall =
  "rounded-full px-3 py-1 text-xs font-semibold";

export const inputClass =
  "mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm transition placeholder:text-stone-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export const labelClass = "text-sm font-medium text-stone-700";

export const cardClass =
  "rounded-2xl border border-stone-200 bg-white p-5 shadow-card";

export const badgeBase =
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium";

export const badgeNeutral = `${badgeBase} bg-stone-100 text-stone-700`;
export const badgeSuccess = `${badgeBase} bg-brand-100 text-brand-800`;
export const badgeWarning = `${badgeBase} bg-amber-100 text-amber-900`;
export const badgeDanger = `${badgeBase} bg-red-100 text-red-800`;

export const pageTitleClass = "font-display text-2xl font-bold tracking-tight";

export const mutedTextClass = "text-sm text-stone-500";

/** The Bawwab gate mark: an open archway. */
export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M7 26V15a9 9 0 0 1 18 0v11"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M12.5 26v-7.5a3.5 3.5 0 0 1 7 0V26"
        fill="currentColor"
        opacity="0.28"
      />
      <path
        d="M4 26h24"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BrandLockup({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="text-brand-700">
        <BrandMark />
      </span>
      <span className="font-display text-xl font-bold tracking-tight">
        {name}
      </span>
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className={pageTitleClass}>{title}</h1>
        {subtitle && <div className={`mt-1 ${mutedTextClass}`}>{subtitle}</div>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  hint,
}: {
  title: string;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 px-6 py-10 text-center">
      <p className="font-medium text-stone-700">{title}</p>
      {hint && <p className="mt-1 text-sm text-stone-500">{hint}</p>}
    </div>
  );
}
