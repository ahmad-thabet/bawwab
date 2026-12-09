import type { TemplateManifest } from "../types";

export const manifest: TemplateManifest = {
  key: "eid-gathering",
  name: { en: "Eid or Ramadan gathering", ar: "تجمع عيد أو رمضان" },
  category: "eid-gathering",
  supportsRtl: true,
  license: "Original layout built with CSS and system fonts. The emoji is rendered by the viewer's system font. No third-party images or fonts.",
  sample: {
    en: { host_names: "Sample family", date: "2027-03-20", time: "19:00", venue: "Family Home", message: "We would love to have you with us." },
    ar: { host_names: "عائلة تجريبية", date: "2027-03-20", time: "19:00", venue: "بيت العائلة", message: "يسعدنا حضوركم." },
  },
  fields: [
    {
      id: "host_names",
      type: "text",
      label: { en: "Host or family name", ar: "اسم المضيف أو العائلة" },
      required: true,
      constraints: { maxLength: 80 },
    },
    { id: "date", type: "date", label: { en: "Date", ar: "التاريخ" }, required: true },
    { id: "time", type: "time", label: { en: "Time", ar: "الوقت" } },
    { id: "venue", type: "location", label: { en: "Venue", ar: "المكان" }, required: true },
    {
      id: "message",
      type: "longtext",
      label: { en: "Message", ar: "رسالة" },
      constraints: { maxLength: 400 },
    },
    {
      id: "accent_color",
      type: "color",
      label: { en: "Accent color", ar: "اللون" },
      default: "#166534",
    },
  ],
};
