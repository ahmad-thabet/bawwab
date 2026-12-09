import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { THEME_COOKIE, parseTheme } from "@/lib/theme";

/** Applies the chosen theme to a signed-in area. Invitations and public pages are never wrapped. */
export async function ThemeScope({ children, className }: { children: ReactNode; className?: string }) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <div data-theme={theme} className={className}>
      {children}
    </div>
  );
}
