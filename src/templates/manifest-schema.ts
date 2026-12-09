import { z } from "zod";

import { locales } from "@/i18n";

import type { TemplateManifest } from "./types";

const localizedText = z.record(z.enum(locales), z.string());

const field = z.object({
  id: z
    .string()
    .min(1)
    .regex(/^[a-z][a-z0-9_]*$/, "field ids are snake_case"),
  type: z.enum([
    "text",
    "longtext",
    "date",
    "time",
    "location",
    "image",
    "color",
    "select",
  ]),
  label: localizedText,
  default: z.string().optional(),
  required: z.boolean().optional(),
  constraints: z
    .object({
      maxLength: z.number().int().positive().optional(),
      min: z.number().optional(),
      max: z.number().optional(),
      values: z.array(z.string()).optional(),
    })
    .optional(),
});

export const manifestSchema = z
  .object({
    key: z
      .string()
      .min(1)
      .regex(/^[a-z][a-z0-9-]*$/, "template keys are kebab-case"),
    name: localizedText,
    category: z.string().min(1),
    supportsRtl: z.literal(true),
    license: z.string().min(10),
    sample: z.record(z.enum(locales), z.record(z.string(), z.string())),
    fields: z.array(field).min(1),
  })
  .superRefine((manifest, ctx) => {
    const ids = new Set<string>();
    for (const f of manifest.fields) {
      if (ids.has(f.id)) {
        ctx.addIssue({ code: "custom", message: `duplicate field id: ${f.id}` });
      }
      ids.add(f.id);
      if (f.type === "select" && !f.constraints?.values?.length) {
        ctx.addIssue({
          code: "custom",
          message: `select field ${f.id} needs constraints.values`,
        });
      }
    }
  });

export function validateManifest(manifest: unknown): TemplateManifest {
  return manifestSchema.parse(manifest) as TemplateManifest;
}
