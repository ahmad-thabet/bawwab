import type { ReactNode } from "react";

import { requireUser } from "@/server/guards";

export default async function ClientLayout({ children }: { children: ReactNode }) {
  await requireUser();
  return <>{children}</>;
}
