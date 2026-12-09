import type { Locale } from ".";

/** Replaces {name} placeholders. Unknown keys become empty text. */
export function fmt(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
}

/**
 * Numerals: Western digits (0-9) in both languages, one choice everywhere.
 * Change `NUMBERING` to "arab" to switch the app to Eastern Arabic digits.
 */
const NUMBERING = "latn";

const tag = (locale: Locale) => `${locale}-u-nu-${NUMBERING}`;

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(tag(locale)).format(value);
}

export function formatDate(value: Date | string | number, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium" }).format(new Date(value));
}

export function formatDateTime(value: Date | string | number, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

/** Plural forms keyed by CLDR category (Arabic uses all six). `other` is required. */
export type PluralForms = { other: string } & Partial<
  Record<"zero" | "one" | "two" | "few" | "many", string>
>;

export function plural(
  forms: PluralForms,
  n: number,
  locale: Locale,
  extra: Record<string, string | number> = {},
): string {
  const category = new Intl.PluralRules(locale).select(n);
  return fmt(forms[category] ?? forms.other, { ...extra, n: formatNumber(n, locale) });
}
