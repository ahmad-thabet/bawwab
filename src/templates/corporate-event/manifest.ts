import type { TemplateManifest } from "../types";

export const manifest: TemplateManifest = {
  key: "corporate-event",
  name: { en: "Corporate Event", ar: "فعالية شركات" },
  category: "corporate",
  supportsRtl: true,
  fields: [
    {
      id: "event_title",
      type: "text",
      label: { en: "Event title", ar: "عنوان الفعالية" },
      required: true,
      constraints: { maxLength: 120 },
    },
    {
      id: "company",
      type: "text",
      label: { en: "Company", ar: "الشركة" },
      constraints: { maxLength: 120 },
    },
    {
      id: "date",
      type: "date",
      label: { en: "Event date", ar: "تاريخ الفعالية" },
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
      id: "agenda",
      type: "longtext",
      label: { en: "Agenda", ar: "جدول الأعمال" },
    },
    {
      id: "accent_color",
      type: "color",
      label: { en: "Accent color", ar: "اللون" },
      default: "#1f2937",
    },
  ],
};
