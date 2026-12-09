import type { ComponentType } from "react";

import type { Locale } from "@/i18n";

import { validateManifest } from "./manifest-schema";
import type { TemplateManifest, TemplateProps } from "./types";
import { manifest as birthdayFunManifest } from "./birthday-fun/manifest";
import { BirthdayFun } from "./birthday-fun/Template";
import { manifest as corporateEventManifest } from "./corporate-event/manifest";
import { CorporateEvent } from "./corporate-event/Template";
import { manifest as engagementEleganceManifest } from "./engagement-elegance/manifest";
import { EngagementElegance } from "./engagement-elegance/Template";
import { manifest as graduationPartyManifest } from "./graduation-party/manifest";
import { GraduationParty } from "./graduation-party/Template";
import { manifest as anniversaryManifest } from "./anniversary/manifest";
import { Anniversary } from "./anniversary/Template";
import { manifest as babyShowerManifest } from "./baby-shower/manifest";
import { BabyShower } from "./baby-shower/Template";
import { manifest as eidGatheringManifest } from "./eid-gathering/manifest";
import { EidGathering } from "./eid-gathering/Template";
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
  { manifest: validateManifest(graduationPartyManifest), Component: GraduationParty },
  { manifest: validateManifest(engagementEleganceManifest), Component: EngagementElegance },
  { manifest: validateManifest(corporateEventManifest), Component: CorporateEvent },
  { manifest: validateManifest(babyShowerManifest), Component: BabyShower },
  { manifest: validateManifest(anniversaryManifest), Component: Anniversary },
  { manifest: validateManifest(eidGatheringManifest), Component: EidGathering },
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
