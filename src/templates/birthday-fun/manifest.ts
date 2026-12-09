import type { TemplateManifest } from "../types";

export const manifest: TemplateManifest = {
  key: "birthday-fun",
  name: { en: "Fun Birthday", ar: "عيد ميلاد مرح" },
  category: "birthday",
  supportsRtl: true,
  license: "Original layout built with CSS and system fonts. No third-party images or fonts.",
  sample: {
    en: { celebrant_name: "Lina", date: "2027-06-20", time: "18:00", venue: "Garden Cafe" },
    ar: { celebrant_name: "لينا", date: "2027-06-20", time: "18:00", venue: "مقهى الحديقة" },
  },
  fields: [
    {
      id: "celebrant_name",
      type: "text",
      label: { en: "Who is celebrating?", ar: "من صاحب العيد؟" },
      required: true,
      constraints: { maxLength: 80 },
    },
    {
      id: "age",
      type: "select",
      label: { en: "Milestone", ar: "العمر" },
      constraints: {
        values: ["1", "16", "18", "21", "30", "40", "50", "other"],
      },
      default: "other",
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
      default: "Come celebrate with us!",
    },
    {
      id: "accent_color",
      type: "color",
      label: { en: "Accent color", ar: "اللون" },
      default: "#d6495b",
    },
  ],
};
