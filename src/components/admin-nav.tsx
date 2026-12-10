"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

import { useI18n } from "@/i18n/provider";

import { isActive, type NavItem } from "./nav-items";
import { buttonSecondary } from "./ui";

function AdminLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <nav aria-label={t.app.nav2.mainNav} className={onNavigate ? "grid gap-1" : "flex flex-wrap gap-1"}>
      {items.map(({ href, label }) => {
        const active = isActive(pathname, href, items);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 ${
              active ? "bg-brand-50 text-brand-800" : "text-stone-700 hover:bg-stone-100"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminNav({ items, controls }: { items: NavItem[]; controls: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const close = () => dialog.current?.close();

  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  useEffect(() => {
    const breakpoint = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (breakpoint.matches) close();
    };
    breakpoint.addEventListener("change", closeOnDesktop);
    return () => breakpoint.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <>
      <div className="hidden min-w-0 lg:order-last lg:block lg:w-full">
        <AdminLinks items={items} />
      </div>
      <div className="lg:hidden">
        <button
          ref={opener}
          type="button"
          className={`${buttonSecondary} min-h-11`}
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
          </svg>
          {t.app.nav2.menu}
        </button>
        <dialog
          ref={dialog}
          aria-label={t.app.nav2.menu}
          className="admin-nav-dialog fixed inset-y-0 start-auto end-0 m-0 h-dvh max-h-none w-80 max-w-[90vw] overscroll-contain border-s border-stone-200 bg-white p-0 text-stone-900 shadow-xl backdrop:bg-black/40"
          onClick={(event) => { if (event.target === event.currentTarget) close(); }}
          onClose={() => opener.current?.focus()}
        >
          <div className="min-h-full px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-stone-200 pb-3">
              <h2 className="font-display text-lg font-bold">{t.app.nav.admin}</h2>
              <button type="button" autoFocus className={`${buttonSecondary} min-h-11`} onClick={close}>
                {t.app.nav2.close}
              </button>
            </div>
            <AdminLinks items={items} onNavigate={close} />
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-3 [&_button]:min-h-11">
              {controls}
            </div>
          </div>
        </dialog>
      </div>
    </>
  );
}
