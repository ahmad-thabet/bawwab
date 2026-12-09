export type UsageLevel = "ok" | "warn" | "full";

/** 80% of a limit warns, 100% blocks (plan v0.9.0 item 5). */
export function usageLevel(used: number, max: number | null | undefined): UsageLevel {
  if (max == null || max <= 0) return "ok";
  if (used >= max) return "full";
  if (used * 100 >= max * 80) return "warn";
  return "ok";
}

export function worstLevel(levels: UsageLevel[]): UsageLevel {
  return levels.includes("full") ? "full" : levels.includes("warn") ? "warn" : "ok";
}
