import type { Locale } from "@/i18n";

export type ShareMessageInput = {
  guestName: string;
  eventTitle: string;
  link: string;
  /** Client-edited message with placeholders; null or empty = built-in text. */
  template?: string | null;
};

export const PLACEHOLDERS = ["greeting", "link", "event"] as const;
export const MESSAGE_MAX = 1000;

const greetings: Record<Locale, (name: string) => string> = {
  en: (name) => `Hi ${name}!`,
  ar: (name) => `أهلاً ${name}!`,
};

/** Built-in messages. They use the same placeholders a client can edit. */
export const DEFAULT_TEMPLATES: Record<Locale, string> = {
  en: "{greeting} You're invited to {event}. Here is your personal invitation link: {link}",
  ar: "{greeting} أنت مدعو إلى {event}. هذا رابط الدعوة الشخصي: {link}",
};

export type TemplateCheck = "ok" | "unknown_placeholder" | "missing_link" | "too_long";

/** Server-side check: only known placeholders, the link must be there. */
export function checkMessageTemplate(template: string): TemplateCheck {
  if (template.length > MESSAGE_MAX) return "too_long";
  for (const m of template.matchAll(/\{([^{}]*)\}/g)) {
    if (!(PLACEHOLDERS as readonly string[]).includes(m[1])) return "unknown_placeholder";
  }
  if (!template.includes("{link}")) return "missing_link";
  return "ok";
}

/**
 * Builds the prefilled share message for a guest in the given language.
 * Pure string building: safe to call client-side so the guest's name never
 * has to appear in a public URL. Replacement is single-pass, so a guest name
 * that contains a placeholder is not expanded.
 */
export function shareMessage(locale: Locale, input: ShareMessageInput): string {
  const template = input.template?.trim() ? input.template : DEFAULT_TEMPLATES[locale];
  const values: Record<string, string> = {
    greeting: greetings[locale](input.guestName),
    link: input.link,
    event: input.eventTitle,
  };
  return template.replace(/\{(greeting|link|event)\}/g, (_, k: string) => values[k]);
}

/** Builds a wa.me share URL with the message encoded as query text. */
export function whatsappShareUrl(message: string, phone?: string | null): string {
  return `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(message)}`;
}
