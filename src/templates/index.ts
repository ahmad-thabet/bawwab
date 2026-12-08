import type { ComponentType } from "react";

import type { Locale } from "@/i18n";

import { validateManifest } from "./manifest-schema";
import type { TemplateManifest, TemplateProps } from "./types";
import { manifest as birthdayFunManifest } from "./birthday-fun/manifest";
import { BirthdayFun } from "./birthday-fun/Template";
import { manifest as weddingClassicManifest } from "./wedding-classic/manifest";
import { WeddingClassic } from "./wedding-classic/Template";

export type RegisteredTemplate = {
  manifest: TemplateManifest;
  Component: ComponentType<TemplateProps>;
};

// Register new templates here (docs/templates.md, plan section 5).
const templates: RegisteredTemplate[] = [
  { manifest: validateManifest(weddingClassicManifest), Component: WeddingClassic },
  { manifest: validateManifest(birthdayFunManifest), Component: BirthdayFun },
];

const byKey = new Map(templates.map((t) => [t.manifest.key, t]));

export function listTemplates(): RegisteredTemplate[] {
  return templates;
}

export function getTemplate(key: string): RegisteredTemplate | null {
  return byKey.get(key) ?? null;
}

export function templateName(
  template: RegisteredTemplate,
  locale: Locale,
): string {
  return template.manifest.name[locale] ?? template.manifest.name.en;
}
