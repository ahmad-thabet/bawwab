"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-full bg-brand-700 px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
    >
      Print / save as PDF
    </button>
  );
}
