import type { ReactNode } from "react";

import { LocaleScope } from "@/components/locale-scope";

// Sample invitations keep the template's own colors, independent of the app theme.
export default function SampleLayout({ children }: { children: ReactNode }) {
  return <LocaleScope>{children}</LocaleScope>;
}
