import type { TemplateManifest } from "../types";

export const manifest: TemplateManifest = {
  key: "engagement-elegance",
  name: { en: "Elegant Engagement", ar: "خطوبة أنيقة" },
  category: "engagement",
  supportsRtl: true,
  license: "Original layout built with CSS and system fonts. No third-party images or fonts.",
  sample: {
    en: { couple_names: "Rana & Khaled", date: "2027-06-20", time: "18:00", venue: "Olive Garden Hall" },
    ar: { couple_names: "رنا وخالد", date: "2027-06-20", time: "18:00", venue: "قاعة حديقة الزيتون" },
  },
  fields: [
    {
      id: "couple_names",
      type: "text",
      label: { en: "Engaged couple", ar: "العروسان" },
      required: true,
      constraints: { maxLength: 120 },
    },
    {
      id: "date",
      type: "date",
      label: { en: "Engagement date", ar: "تاريخ الخطوبة" },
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
    },
    {
      id: "message",
      type: "longtext",
      label: { en: "Message", ar: "رسالة" },
      default: "We said yes!",
    },
    {
      id: "accent_color",
      type: "color",
      label: { en: "Accent color", ar: "اللون" },
      default: "#b8860b",
    },
  ],
};
