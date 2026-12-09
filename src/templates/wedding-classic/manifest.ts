import type { TemplateManifest } from "../types";

export const manifest: TemplateManifest = {
  key: "wedding-classic",
  name: { en: "Classic Wedding", ar: "زفاف كلاسيكي" },
  category: "wedding",
  supportsRtl: true,
  license: "Original layout built with CSS and system fonts. No third-party images or fonts.",
  sample: {
    en: { couple_names: "Layla & Omar", date: "2027-06-20", time: "18:00", venue: "Grand Hall, Ramallah" },
    ar: { couple_names: "ليلى وعمر", date: "2027-06-20", time: "18:00", venue: "قاعة الأفراح، رام الله" },
  },
  fields: [
    {
      id: "couple_names",
      type: "text",
      label: { en: "Couple's names", ar: "اسما العرسان" },
      required: true,
      constraints: { maxLength: 120 },
    },
    {
      id: "date",
      type: "date",
      label: { en: "Wedding date", ar: "تاريخ الزفاف" },
      required: true,
    },
    {
      id: "time",
      type: "time",
      label: { en: "Time", ar: "الوقت" },
    },
    {
      id: "venue",
      type: "location",
      label: { en: "Venue", ar: "المكان" },
      required: true,
      constraints: { maxLength: 200 },
    },
    {
      id: "message",
      type: "longtext",
      label: { en: "Invitation message", ar: "نص الدعوة" },
      default: "Together with their families",
    },
    {
      id: "accent_color",
      type: "color",
      label: { en: "Accent color", ar: "اللون" },
      default: "#8c6d4f",
    },
  ],
};
