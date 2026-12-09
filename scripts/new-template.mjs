// Creates a template skeleton: node scripts/new-template.mjs my-template-key
// Then register it in src/templates/index.ts and follow docs/templates.md.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const key = process.argv[2];
if (!key || !/^[a-z][a-z0-9-]*$/.test(key)) {
  console.error("Usage: node scripts/new-template.mjs <kebab-case-key>");
  process.exit(1);
}
const dir = `src/templates/${key}`;
if (existsSync(dir)) {
  console.error(`${dir} already exists`);
  process.exit(1);
}
const component = key
  .split("-")
  .map((p) => p[0].toUpperCase() + p.slice(1))
  .join("");
mkdirSync(dir, { recursive: true });

writeFileSync(
  `${dir}/manifest.ts`,
  `import type { TemplateManifest } from "../types";

export const manifest: TemplateManifest = {
  key: "${key}",
  name: { en: "TODO English name", ar: "TODO الاسم بالعربية" },
  category: "${key}",
  supportsRtl: true,
  // Say where fonts and images come from and their license. Required.
  license: "Original layout built with CSS and system fonts. No third-party images or fonts.",
  // Dummy content for the admin preview and the tests. Never real data.
  sample: {
    en: { title: "Sample title", date: "2027-01-01", venue: "Sample venue" },
    ar: { title: "عنوان تجريبي", date: "2027-01-01", venue: "مكان تجريبي" },
  },
  fields: [
    {
      id: "title",
      type: "text",
      label: { en: "Title", ar: "العنوان" },
      required: true,
      constraints: { maxLength: 80 },
    },
    { id: "date", type: "date", label: { en: "Date", ar: "التاريخ" }, required: true },
    { id: "venue", type: "location", label: { en: "Venue", ar: "المكان" }, required: true },
  ],
};
`,
);

writeFileSync(
  `${dir}/Template.tsx`,
  `import type { TemplateProps } from "../types";

export function ${component}({ content, guestName, locale }: TemplateProps) {
  const isAr = locale === "ar";
  return (
    <div dir={isAr ? "rtl" : "ltr"} className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <p className="text-lg">
        {guestName
          ? isAr
            ? \`مرحباً \${guestName}، أنت مدعو\`
            : \`Hello \${guestName}, you are invited\`
          : isAr
            ? "أنت مدعو"
            : "You are invited"}
      </p>
      <h1 className="mt-3 text-4xl font-bold">{content.title}</h1>
      <p className="mt-6">{content.date}</p>
      <p>{content.venue}</p>
    </div>
  );
}
`,
);

console.log(`Created ${dir}. Next: import both files in src/templates/index.ts and add it to templates.`);
