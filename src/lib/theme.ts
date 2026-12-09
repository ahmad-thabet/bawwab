export const THEME_COOKIE = "bw_theme";
export const themes = ["system", "dark", "light"] as const;
export type Theme = (typeof themes)[number];

export function parseTheme(value: string | null | undefined): Theme {
  return themes.find((t) => t === value) ?? "system";
}

export function nextTheme(current: Theme): Theme {
  return themes[(themes.indexOf(current) + 1) % themes.length];
}
