import type { TemplateManifest } from "../types";

export const manifest: TemplateManifest = {
  key: "engagement-elegance",
  name: { en: "Elegant Engagement", ar: "خطوبة أنيقة" },
  category: "engagement",
  supportsRtl: true,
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
