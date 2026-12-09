"use client";

import { ErrorState } from "@/components/route-states";

export default function RouteError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState reset={reset} />;
}
