import type { TemplateManifest } from "../types";

export const manifest: TemplateManifest = {
  key: "graduation-party",
  name: { en: "Graduation Party", ar: "حفلة تخرج" },
  category: "graduation",
  supportsRtl: true,
  fields: [
    {
      id: "graduate_name",
      type: "text",
      label: { en: "Who is graduating?", ar: "من الخريج أو الخريجة؟" },
      required: true,
      constraints: { maxLength: 80 },
    },
    {
      id: "degree",
      type: "text",
      label: { en: "Degree or class", ar: "الشهادة أو الصف" },
      constraints: { maxLength: 120 },
    },
    {
      id: "date",
      type: "date",
      label: { en: "Party date", ar: "تاريخ الحفلة" },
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
      default: "Join us to celebrate this achievement!",
    },
    {
      id: "accent_color",
      type: "color",
      label: { en: "Accent color", ar: "اللون" },
      default: "#1e40af",
    },
  ],
};
