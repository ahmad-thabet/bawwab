import type { ReactNode } from "react";

import { LocaleScope } from "@/components/locale-scope";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <LocaleScope>{children}</LocaleScope>;
}
