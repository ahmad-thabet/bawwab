import type { Locale } from "@/i18n";

/** Field types supported by the manifest (plan section 5). */
export type FieldType =
  | "text"
  | "longtext"
  | "date"
  | "time"
  | "location"
  | "image"
  | "color"
  | "select";

export type LocalizedText = Record<Locale, string>;

export type FieldConstraints = {
  maxLength?: number;
  min?: number;
  max?: number;
  /** Required for select fields. */
  values?: string[];
};

export type TemplateField = {
  id: string;
  type: FieldType;
  label: LocalizedText;
  default?: string;
  required?: boolean;
  constraints?: FieldConstraints;
};

export type TemplateManifest = {
  key: string;
  name: LocalizedText;
  category: string;
  supportsRtl: true;
  /** Where the template's fonts and images come from and under which license. Required. */
  license: string;
  /** Dummy content per language for previews and tests. */
  sample: Record<Locale, EventContent>;
  fields: TemplateField[];
};

/** Validated invitation content: field id -> value. */
export type EventContent = Record<string, string>;

/** Props every template receives. guestName is the reserved prop. */
export type TemplateProps = {
  content: EventContent;
  guestName?: string;
  locale: Locale;
};
