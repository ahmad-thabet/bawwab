import Link from "next/link";

import { BrandMark } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <span className="text-brand-300">
        <BrandMark className="h-14 w-14" />
      </span>
      <h1 className="mt-4 font-display text-xl font-semibold">
        This invitation is not available
      </h1>
      <p className="mt-2 text-stone-500">هذه الدعوة غير متاحة</p>
      <Link
        href="/"
        className="mt-6 text-sm font-medium text-brand-700 hover:underline"
      >
        Bawwab
      </Link>
    </main>
  );
}
