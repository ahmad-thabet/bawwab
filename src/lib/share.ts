import type { Locale } from "@/i18n";

export type ShareMessageInput = {
  guestName: string;
  eventTitle: string;
  link: string;
};

const templates: Record<Locale, (input: ShareMessageInput) => string> = {
  en: ({ guestName, eventTitle, link }) =>
    `Hi ${guestName}! You're invited to ${eventTitle}. Here is your personal invitation link: ${link}`,
  ar: ({ guestName, eventTitle, link }) =>
    `أهلاً ${guestName}! أنت مدعو إلى ${eventTitle}. هذا رابط الدعوة الشخصي: ${link}`,
};

/**
 * Builds the prefilled share message for a guest in the given language.
 * Pure string building: safe to call client-side so the guest's name never
 * has to appear in a public URL.
 */
export function shareMessage(locale: Locale, input: ShareMessageInput): string {
  return templates[locale](input);
}

/** Builds a wa.me share URL with the message encoded as query text. */
export function whatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
