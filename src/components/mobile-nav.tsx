"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/i18n/provider";

import type { NavItem } from "./app-header";

const linkBase = "rounded-full px-3 py-2 text-sm font-medium transition";

function isActive(pathname: string, href: string, all: NavItem[]): boolean {
  if (pathname === href) return true;
  // Longest matching prefix wins, so /admin does not light up on /admin/clients.
  const best = all
    .filter((i) => pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return best?.href === href;
}

/** Phone navigation (hidden from md up): bottom tabs for a few links, a drawer for many. */
export function MobileNav({ items }: { items: NavItem[] }) {
  return items.length <= 4 ? <BottomTabs items={items} /> : <Drawer items={items} />;
}

function BottomTabs({ items }: { items: NavItem[] }) {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <nav
      aria-label={t.app.nav2.mainNav}
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-stone-200 bg-white/95 backdrop-blur md:hidden"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(pathname, item.href, items) ? "page" : undefined}
          className={`flex min-h-12 flex-1 items-center justify-center px-2 text-center text-sm font-medium ${
            isActive(pathname, item.href, items) ? "text-brand-700" : "text-stone-600"
          }`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

function Drawer({ items }: { items: NavItem[] }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  // Close after navigating.
  useEffect(() => setOpen(false), [pathname]);

  // Focus trap, Escape to close, and focus back on the opener.
  useEffect(() => {
    if (!open) return;
    const root = panel.current;
    const focusable = () =>
      Array.from(root?.querySelectorAll<HTMLElement>("a[href], button") ?? []);
    focusable()[0]?.focus();
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setOpen(false);
        return;
      }
      if (ev.key !== "Tab") return;
      const els = focusable();
      if (els.length === 0) return;
      const first = els[0];
      const last = els[els.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const trigger = opener.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        ref={opener}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={`${linkBase} border border-stone-300 bg-white text-stone-700`}
      >
        {t.app.nav2.menu}
      </button>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={t.app.nav2.menu}>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <div
            ref={panel}
            className="absolute inset-y-0 end-0 flex w-72 max-w-[85vw] flex-col gap-1 bg-white p-4 shadow-xl"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={`${linkBase} self-end border border-stone-300 text-stone-700`}
            >
              {t.app.nav2.close}
            </button>
            <nav aria-label={t.app.nav2.mainNav} className="mt-2 flex flex-col">
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(pathname, item.href, items) ? "page" : undefined}
                  className={`${linkBase} min-h-11 ${
                    isActive(pathname, item.href, items)
                      ? "bg-brand-50 text-brand-800"
                      : "text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
